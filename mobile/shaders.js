/**
 * The look of the phone page: one material for the city, one for the bare ground, one for the city too far away to
 * be drawn piece by piece, one for the hills, and one for drawing shadows. The light, the air and the weather are the game's own:
 * render/sky.js writes them into the uniforms of render/atmosphere.js, which every material here gets (`install` there), and
 * `phone.light` adds what the game keeps in three.js's lights and in its post chain. The sky itself is the game's.
 */
(function (Rome) {
  'use strict';

  const phone = (Rome.phone = Rome.phone || {});
  const vec = (a) => 'vec3(' + a.map((v) => v.toFixed(4)).join(', ') + ')';
  const HEAD = 'precision highp float; precision highp int;';
  const CASCADES = [{ half: 85, size: 2048 }, { half: 420, size: 2048 }]; // m round the camera that have shadows: fine, coarse

  const V3 = () => ({ value: new THREE.Vector3(1, 1, 1) });
  /** Of the page alone: the light of the sun, of the sky and of the ground, that light against the one the city was packed in, and the film. */
  const own = { uSunLight: V3(), uSkyLit: V3(), uGroundLit: V3(), uPhotoTint: V3(), uExposure: { value: 1.75 }, uSaturation: { value: 1.2 }, uContrast: { value: 0.3 } };
  /** What render/sky.js wants of a renderer: its two lights, and the numbers of render/post.js; they end up in `own`. */
  phone.light = function (scene, head) {
    const look = Rome.looks.now, sun = new THREE.DirectionalLight(), hemisphere = new THREE.HemisphereLight(), L = head.light, up = (sunlight, sky, dir) => sunlight.map((v, k) => v * Math.max(0, dir[1]) + sky[k]), then = up(L.sun, L.sky, L.dir);
    scene.add(sun, hemisphere);
    const post = { settings: { exposure: 1.75 / look.gain, bloom: 0, contrast: 0.3 / look.contrast, saturation: 1.2 / look.saturation, vignette: 0 }, finalMat: { uniforms: { uExposure: own.uExposure, uSaturation: own.uSaturation, uContrast: own.uContrast, uBloom: {}, uVignette: {} } } };
    return {
      sun, hemisphere, post,
      /** After the sky has moved on. */
      update() {
        const U = Rome.atmosphere.uniforms, put = (u, c, k) => u.value.set(c.r * k, c.g * k, c.b * k);
        sun.position.copy(U.uLightDir.value);
        sun.updateMatrixWorld();
        hemisphere.updateMatrixWorld();
        put(own.uSunLight, sun.color, sun.intensity);
        put(own.uSkyLit, hemisphere.color, hemisphere.intensity);
        put(own.uGroundLit, hemisphere.groundColor, hemisphere.intensity);
        const now = up(own.uSunLight.value.toArray(), own.uSkyLit.value.toArray(), U.uLightDir.value.toArray());
        own.uPhotoTint.value.set(...now.map((v, k) => v / then[k]));
      },
    };
  };
  const GRADES = Object.values(Rome.schema.GRADES).map((g) => g.color).concat(Rome.schema.UNGRADED_COLOR); // of 1 to 5, as tools/mobile/gather.js numbers them
  /** How sure we are of what is seen, as its colour: `uSure` 1 shows it. What has no grade is drawn paler, in grey. */
  const SURE = `
    uniform float uSure;
    vec3 sureOf(float grade, vec3 c) {
      if (grade < 0.5) return mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, 0.35);
      return ${GRADES.slice(0, -1).map((g, i) => `grade < ${i + 1}.5 ? ${vec(new THREE.Color(g).toArray())} : `).join('')}${vec(new THREE.Color(GRADES[GRADES.length - 1]).toArray())};
    }`;
  const FILM = `
    uniform float uExposure, uSaturation, uContrast;
    vec3 film(vec3 x) {
      const mat3 m1 = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777);
      const mat3 m2 = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);
      x = m1 * (x * uExposure);
      vec3 c = clamp(m2 * ((x * (x + 0.0245786) - 0.000090537) / (x * (0.983729 * x + 0.4329510) + 0.238081)), 0.0, 1.0);
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = max(mix(vec3(l), c, uSaturation), 0.0);
      c = mix(c, c * c * (3.0 - 2.0 * c), uContrast);
      return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
    }`;
  /** The page's own air near the ground, thinner and cheaper than the game's. High up it is the game's (`uAloft`, render/atmosphere.js). After its GLSL. */
  const AIR = `
    vec3 phoneHaze(vec3 d) {
      float mu = dot(d, uLightDir), s = max(mu, 0.0), low = 0.5 + 0.5 * mu;
      vec3 c = mix(uHazeShade, uHazeSun, 0.08 + 0.55 * s * s * s) + uHorizon * (0.2 + 0.8 * low * low) * max(0.0, 1.0 - 2.5 * abs(d.y));
      return uAloft > 0.0 ? mix(c, romeHaze(d), uAloft) : c;
    }
    float phoneAir(vec3 o, vec3 d, float t) {
      float od = t * uFogMul * mix(0.0003, 0.0009, smoothstep(0.0, 900.0, t));
      if (uAloft > 0.0) od = mix(od, romeOpticalAloft(o, d, t), uAloft);
      return 1.0 - exp(-od);
    }`;
  /** What the page's own materials share. */
  const COMMON = `
    ${Rome.atmosphere.glsl()} ${AIR} ${FILM}
    uniform vec3 uSunLight, uSkyLit, uGroundLit;`;

  /** Before anything is compiled: the game's air for all that is drawn by the game's own files, and this film for their colours. */
  phone.install = function (renderer, far) {
    Object.assign(Rome.atmosphere.uniforms, own);
    Rome.atmosphere.install(far);
    const chunk = THREE.ShaderChunk, swap = (key, a, b) => { if (!chunk[key].includes(a)) throw new Error('render/atmosphere.js has another ' + key); chunk[key] = chunk[key].replace(a, b); };
    chunk.fog_pars_fragment += AIR;
    swap('fog_fragment', 'romeHaze(romeDir)', 'phoneHaze(romeDir)');
    swap('fog_fragment', 'romeFogAmount(cameraPosition, romeDir, romeT, vFogWorld)', 'phoneAir(cameraPosition, romeDir, romeT)');
    const from = 'vec3 CustomToneMapping( vec3 color ) { return color; }';
    if (!chunk.tonemapping_pars_fragment.includes(from)) throw new Error('three.js has another CustomToneMapping');
    chunk.tonemapping_pars_fragment = chunk.tonemapping_pars_fragment.replace(from, FILM + ' vec3 CustomToneMapping( vec3 color ) { return film( color ); }');
    renderer.toneMapping = THREE.CustomToneMapping;
  };

  /** The material's inputs that change, and those that all share. */
  const SHADE = `
      uniform highp sampler2DShadow uShadow0, uShadow1; uniform mat4 uShadowM0, uShadowM1;
      float four(highp sampler2DShadow map, vec3 q, float e) {
        return 0.25 * (texture(map, q + vec3(-e, -e, 0.0)) + texture(map, q + vec3(e, -e, 0.0)) + texture(map, q + vec3(-e, e, 0.0)) + texture(map, q + vec3(e, e, 0.0)));
      }
      bool within(vec3 q) { return all(greaterThan(q, vec3(0.01))) && all(lessThan(q, vec3(0.99))); }
      float sunAt(vec3 p, vec3 n) {
        vec3 q = (uShadowM0 * vec4(p + n * 0.12 + uLightDir * 0.08, 1.0)).xyz;
        if (within(q)) return four(uShadow0, q, ${(0.7 / CASCADES[0].size).toFixed(6)});
        q = (uShadowM1 * vec4(p + n * 0.5 + uLightDir * 0.3, 1.0)).xyz;
        return within(q) ? four(uShadow1, q, ${(0.7 / CASCADES[1].size).toFixed(6)}) : 1.0;
      }`;
  /** Lets the shadows of the city fall on what a file of the game draws with `material`: `from` and `to` in its fragment shader, where `phoneSun` is the share of the sun there. */
  phone.shaded = function (material, shared, from, to) {
    const before = material.onBeforeCompile, key = material.customProgramCacheKey();
    material.onBeforeCompile = function (shader, renderer) {
      before.call(this, shader, renderer);
      for (const n of ['uShadow0', 'uShadow1', 'uShadowM0', 'uShadowM1']) shader.uniforms[n] = shared[n];
      shader.fragmentShader = shader.fragmentShader.replace('void main() {', SHADE + '\n void main() {\n float phoneSun = sunAt(vFogWorld, vec3(0.0, 1.0, 0.0));').replace(from, to);
    };
    material.customProgramCacheKey = () => key + ' in the shade';
  };

  const LIT = `
      uniform vec3 cameraPosition;
      uniform highp sampler2DArray uTex; uniform float uSize[32];
      uniform sampler2D uCover; uniform vec4 uCoverBox;
      ${SHADE}
      vec4 laid(vec2 p) { return texture(uCover, (p - uCoverBox.xy) * uCoverBox.zw); } // the colour as its root, and how much is covered
      vec3 finish(vec3 c, vec3 n, float open, vec3 p, float dist, vec3 glow) {
        float nl = max(dot(n, uLightDir), 0.0);
        float sun = nl > 0.0 ? sunAt(p, n) * nl * (0.7 + 0.3 * open) : 0.0;
        float side = dot(n.xz, normalize(uLightDir.xz + vec2(1e-4)));
        vec3 sky = mix(uGroundLit, uSkyLit, 0.5 + 0.5 * n.y) * (side > 0.0 ? mix(vec3(1.0), uFillSun, side) : mix(vec3(1.0), uFillAway, -side));
        c *= 1.0 - 0.3 * uWet * max(n.y, 0.0);
        c *= (uSunLight * sun + (sky + uBounce * max(dot(n, uBounceDir), 0.0)) * open) * 0.3183;
        vec3 d = (p - cameraPosition) / dist;
        return film(mix(c + glow, phoneHaze(d), phoneAir(cameraPosition, d, dist)));
      }`;

  /** The materials for `head`, the header of data/shared.js, with the uniforms `shared`. */
  phone.materials = function (head, shared) {
    const L = head.light, marks = head.marks, is = (m) => 'vKind.y == ' + marks[m].toFixed(1), lamp = vec(new THREE.Color(Rome.palette.lampGlow).toArray()), pane = vec(new THREE.Color(Rome.palette.windowGlow).toArray()), at = (n) => head.layers.indexOf(n).toFixed(1), make = (options) => new THREE.RawShaderMaterial(Object.assign({ glslVersion: THREE.GLSL3 }, options));
    // `copies`: of a shape that is drawn in many places (things.js), each with its own `instanceMatrix`.
    const built = (copies) => make({
      uniforms: shared,
      // A corner is shared by triangles that face differently: `flat` takes the normal of the last corner of each (tiles.js).
      vertexShader: `${HEAD}
        uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
        in vec4 position; in vec4 aCol; in vec4 aNor; ${copies ? 'in mat4 instanceMatrix;' : ''}
        out vec4 vCol; out vec3 vWorld; flat out vec3 vN; flat out vec3 vKind;
        void main() {
          vec4 w = modelMatrix * ${copies ? 'instanceMatrix *' : ''} vec4(position.xyz, 1.0);
          vKind = vec3(mod(position.w, 256.0), floor(position.w / 256.0), floor(aNor.w * 255.0 + 0.5));
          vN = mix(aNor.xyz * 255.0, aNor.xyz * 255.0 - 256.0, step(127.5, aNor.xyz * 255.0)) + vec3(0.0, 1e-4, 0.0);
          vN = normalize(${copies ? 'mat3(instanceMatrix) * vN' : 'vN'});
          vCol = vec4(aCol.rgb * aCol.rgb, aCol.a);
          vWorld = w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: `${HEAD}
        in vec4 vCol; in vec3 vWorld; flat in vec3 vN; flat in vec3 vKind;
        out vec4 color;
        ${COMMON} ${SURE} ${LIT}
        void main() {
          float dist = distance(vWorld, cameraPosition), level = length(vN.xz);
          vec3 c = vCol.rgb;
          if (vKind.y == 15.0) { vec4 on = laid(vWorld.xz); c = mix(c, on.rgb * on.rgb / max(on.a * on.a, 0.01), smoothstep(0.4, 0.6, on.a)); }
          if (uSure > 0.5) c = sureOf(vKind.z, c);
          if (vKind.x < 100.0) {
            // the pattern lies along the wall or up the roof, whichever way it faces; on level ground along the map
            vec2 uv = vWorld.xz;
            if (level > (vKind.x == ${at('tile')} ? 0.08 : 0.6)) uv = vec2(dot(vWorld.xz, vec2(vN.z, -vN.x) / level), vWorld.y / level);
            vec3 t = texture(uTex, vec3(uv / uSize[int(vKind.x)], vKind.x)).rgb;
            c *= vKind.x == ${at('brick')} ? t * 4.0 : t * 2.0;
          }
          c *= 0.87 + 0.26 * romeNoise(vWorld.xz * 0.19 + vWorld.y * vec2(0.07, 0.11));
          float open = vCol.a;
          vec3 glow = vec3(0.0);
          if (${is('opening')}) { // a window or a door: its closing, and by night here and there a lamp behind it (render/openings.js)
            float code = floor(vCol.a * 255.0 + 0.5), closing = floor(code / 32.0), seed = code - closing * 32.0;
            open = 0.55;
            if (closing != 1.0 && closing != 5.0) glow = ${pane} * 0.55 * step(romeHash(vec2(seed, 7.3 + closing)) * 0.97 + 0.02, uWindows * 0.6);
          } else if (vKind.y > 0.5) { // the rooms of the shops, shut or lit after dark, and fires (world/shoplife.js)
            if (${is('room')}) open *= 1.0 - 0.8 * uShopShut;
            else if (${is('lit')}) glow = c * ${lamp} * 1.6 * uShopLamp;
            else if (${is('ember')} || ${is('fire')}) glow = ${lamp} * (0.5 + 1.5 * uShopLamp);
          }
          vec3 lit = finish(c, vN, open, vWorld, dist, glow);
          if (vKind.x == ${at('water')} && vN.y > 0.9) { // the sky lies on water, the more the flatter one looks
            float flatly = pow(1.0 - max(normalize(cameraPosition - vWorld).y, 0.0), 4.0);
            float wave = romeNoise(vWorld.xz * 0.7 + uSkyTime * vec2(0.35, 0.22)) * 0.6 + romeNoise(vWorld.xz * 1.9 - uSkyTime * vec2(0.3, 0.45)) * 0.4;
            lit = mix(lit, film(mix(uSkyMid, uHazeShade, flatly)), clamp(0.1 + 0.6 * flatly * (0.6 + 0.8 * wave) + 0.16 * smoothstep(0.62, 0.8, wave), 0.0, 1.0));
          }
          color = vec4(lit, 1.0);
        }`,
    });
    const city = built(false), copies = built(true);
    const ground = make({
      uniforms: shared,
      vertexShader: `${HEAD} uniform mat4 modelMatrix, viewMatrix, projectionMatrix; in vec4 position; in vec4 aNor; out vec3 vWorld; out vec3 vN;
        void main() { vec4 w = modelMatrix * vec4(position.xyz, 1.0); vWorld = w.xyz; vN = mix(aNor.xyz * 255.0, aNor.xyz * 255.0 - 256.0, step(127.5, aNor.xyz * 255.0)) / 127.0; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `${HEAD} in vec3 vWorld; in vec3 vN; out vec4 color;
        ${COMMON} ${SURE} ${LIT}
        void main() {
          float dist = distance(vWorld, cameraPosition);
          float g = smoothstep(0.3, 0.7, romeNoise(vWorld.xz * 0.0093 + 3.1) * 0.65 + romeNoise(vWorld.xz * 0.031) * 0.35);
          vec3 c = mix(${vec(L.dry)}, ${vec(L.green)}, g);
          vec4 on = laid(vWorld.xz);
          c = mix(c, on.rgb * on.rgb / max(on.a * on.a, 0.01), smoothstep(0.35, 0.65, on.a + 0.3 * (romeNoise(vWorld.xz * 1.3) - 0.5)));
          c *= texture(uTex, vec3(vWorld.xz / 4.0, ${at('dirt')})).rgb * 2.0 * (0.85 + 0.3 * romeNoise(vWorld.xz * 0.19));
          if (uSure > 0.5) c = sureOf(0.0, c);
          color = vec4(finish(c, normalize(vN), 1.0, vWorld, dist, vec3(0.0)), 1.0);
        }`,
    });
    // The city from afar: a cloth over its heights with its picture from above on it (tools/mobile/pack.js, `sunlit`).
    const skyline = make({
      uniforms: shared,
      vertexShader: `${HEAD} uniform mat4 viewMatrix, projectionMatrix; uniform vec4 uCoverBox; in vec3 position; out vec3 vWorld; out vec2 vUv;
        void main() { vWorld = position; vUv = (position.xz - uCoverBox.xy) * uCoverBox.zw; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `${HEAD} uniform vec3 cameraPosition, uPhotoTint; uniform float uBare; uniform sampler2D uPhoto, uSureMap; in vec3 vWorld; in vec2 vUv; out vec4 color;
        ${COMMON} ${SURE}
        void main() {
          float dist = distance(vWorld, cameraPosition);
          if (dist < uBare) discard; // there the city itself stands
          vec3 c = texture(uPhoto, vUv).rgb;
          if (uSure > 0.5) { float q = floor(texture(uSureMap, vUv).r * 255.0 + 0.5), l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = q < 0.5 ? mix(vec3(l), c, 0.35) : sqrt(sureOf(q, c)) * clamp(l * 1.5, 0.3, 1.0); }
          vec3 d = (vWorld - cameraPosition) / dist;
          color = vec4(film(mix(c * c * ${head.photo[2].toFixed(2)} * uPhotoTint, phoneHaze(d), phoneAir(cameraPosition, d, dist))), 1.0);
        }`,
    });
    const depthOf = (copies) => make({
      side: THREE.DoubleSide, colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 3,
      vertexShader: `${HEAD} uniform mat4 modelMatrix, viewMatrix, projectionMatrix; in vec4 position; ${copies ? 'in mat4 instanceMatrix;' : ''} void main() { gl_Position = projectionMatrix * viewMatrix * modelMatrix * ${copies ? 'instanceMatrix *' : ''} vec4(position.xyz, 1.0); }`,
      fragmentShader: `${HEAD} out vec4 color; void main() { color = vec4(1.0); }`,
    });
    // The game's sky, behind all that is drawn: at the end, so that only what is seen of it is worked out.
    const sky = Rome.atmosphere.buildSky(100);
    sky.material.depthTest = true;
    sky.material.vertexShader = sky.material.vertexShader.replace(/gl_Position = [^;]*;/, 'gl_Position = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.0); gl_Position.z = gl_Position.w;');
    sky.renderOrder = 10;
    return { city, copies, ground, skyline, depth: depthOf(false), depthOfCopies: depthOf(true), sky };
  };

  const COARSE = 8, BLOCK = 32; // squares of the map between two corners of the cloth, and corners to the side of one mesh of it
  const SUNK = 3; // m that it lies lower, so that what is drawn in full stands out of it
  /** The city from afar, in meshes. `tall`: the highest surface of each square, in steps. */
  phone.skyline = function (M, tall, material) {
    const group = new THREE.Group(), cols = Math.ceil(M.W / COARSE) + 1, rows = Math.ceil(M.H / COARSE) + 1, height = new Float32Array(cols * rows), half = COARSE / 2;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        let sum = 0, n = 0;
        for (let j = Math.max(0, r * COARSE - half); j < Math.min(M.H, r * COARSE + half); j++) for (let i = Math.max(0, c * COARSE - half); i < Math.min(M.W, c * COARSE + half); i++) { sum += tall[j * M.W + i]; n++; }
        height[r * cols + c] = n ? (sum / n) * M.step : 0;
      }
    }
    for (let r0 = 0; r0 < rows - 1; r0 += BLOCK) {
      for (let c0 = 0; c0 < cols - 1; c0 += BLOCK) {
        const r1 = Math.min(rows - 1, r0 + BLOCK), c1 = Math.min(cols - 1, c0 + BLOCK), wide = c1 - c0 + 1, pos = [], index = [];
        for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) pos.push(M.x0 + Math.min(M.W, c * COARSE) * M.cell, height[r * cols + c] - SUNK, M.z0 + Math.min(M.H, r * COARSE) * M.cell);
        for (let r = 0; r < r1 - r0; r++) for (let c = 0; c < wide - 1; c++) { const a = r * wide + c; index.push(a, a + wide, a + 1, a + 1, a + wide, a + wide + 1); }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setIndex(index);
        g.computeBoundingSphere();
        group.add(new THREE.Mesh(g, material));
      }
    }
    return group;
  };

  /**
   * All that lies outside the map, with the game's own files: the hills (render/mountains.js), and for the view from the air the open country
   * (render/country.js) and the ring of ground between it and the map, `ring`, one of the pieces of data/shared.js.
   */
  phone.outside = function (head, ring, far) {
    const L = head.terrain, B = head.bounds, grid = Uint16Array.from({ length: L.cols * L.rows }, (_, k) => parseInt(L.heights.substr(k * 2, 2), 36));
    const heightAt = (x, z) => {
      const u = Math.min(L.cols - 1.001, Math.max(0, (x - L.x0) / L.cell)), v = Math.min(L.rows - 1.001, Math.max(0, (z - L.z0) / L.cell)), i = Math.floor(u), j = Math.floor(v), a = u - i, k = j * L.cols + i;
      return ((grid[k] * (1 - a) + grid[k + 1] * a) * (1 - v + j) + (grid[k + L.cols] * (1 - a) + grid[k + L.cols + 1] * a) * (v - j)) / 10;
    };
    const hills = Rome.mountains.build(far), country = Rome.country.build({ bounds: B }, { heightAt }, false);
    hills.renderOrder = 9; // just before the sky, and like it only where nothing else is
    hills.material.depthTest = true;
    const n = ring.pos.length / 4, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), up = new Float32Array(n * 3), at = new Float32Array(n * 2), g = new THREE.BufferGeometry();
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 3; k++) { pos[i * 3 + k] = ring.min[k] + ring.pos[i * 4 + k] * ring.s[k]; col[i * 3 + k] = (ring.rest[i * 8 + k] / 255) ** 2; }
      const x = pos[i * 3], z = pos[i * 3 + 2];
      at[i * 2] = Math.hypot(Math.max(B.minX - x, 0, x - B.maxX), Math.max(B.minZ - z, 0, z - B.maxZ));
      const d = L.cell / 2, gx = heightAt(x - d, z) - heightAt(x + d, z), gz = heightAt(x, z - d) - heightAt(x, z + d), l = Math.hypot(gx, 2 * d, gz); // smooth, as the ground of the map
      up.set([gx / l, (2 * d) / l, gz / l], i * 3);
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(up, 3));
    g.setAttribute('aLand', new THREE.BufferAttribute(at, 2));
    g.setIndex(new THREE.BufferAttribute(ring.index, 1));
    const near = new THREE.Mesh(g, Rome.country.land());
    near.renderOrder = country.children[0].renderOrder = 5; // after the city, which hides much of it
    return { hills, country, near };
  };

  const COUNTRY = 24000; // m to the end of what is drawn from the air, as in render/context.js
  /** How far one sees, by how high one is (ecs/systems/sight.js). The whole city is always there, so nothing has to be built further out. */
  phone.sight = function (bounds, terrain, camera, outside) {
    const near = camera.near, far = camera.far, uAloft = Rome.atmosphere.uniforms.uAloft;
    const setAloft = (k, high) => {
      const from = high > 130 ? Math.min(2, near + (high - 130) / 40) : near, to = k > 0 ? COUNTRY : far;
      uAloft.value = k;
      if (from === camera.near && to === camera.far) return;
      if (to !== camera.far) { outside.country.visible = k > 0; outside.hills.whole(k > 0); }
      camera.near = from;
      camera.far = to;
      camera.updateProjectionMatrix();
    };
    const sight = new Rome.systems.SightSystem({ bounds, ground: terrain }, { setAloft }, { loadRadius: 0, setReach() {} });
    sight._lay = () => {};
    return sight;
  };

  /**
   * The shadows of the sun or the moon, in two maps that follow the camera: a fine one close by and a coarse one. Each is drawn
   * again only when the camera has left its middle, the city round it has changed or the light has moved on, at most one a frame.
   */
  phone.Shadows = class {
    /** `materials`: of what is one mesh, and of copies; `things`: the group that holds those (things.js), or null. */
    constructor(renderer, scene, materials, shared) {
      Object.assign(this, { renderer, scene, material: materials.depth, ofCopies: materials.depthOfCopies, things: null });
      this.dir = new THREE.Vector3();
      this.maps = CASCADES.map(({ half, size }, i) => {
        const depth = new THREE.DepthTexture(size, size, THREE.UnsignedIntType);
        depth.compareFunction = THREE.LessEqualCompare;
        depth.minFilter = depth.magFilter = THREE.LinearFilter;
        const camera = new THREE.OrthographicCamera(-half, half, half, -half, 1, 900);
        camera.up.set(0, 0, -1);
        shared['uShadow' + i] = { value: depth };
        shared['uShadowM' + i] = { value: new THREE.Matrix4() };
        return { half, size, camera, matrix: shared['uShadowM' + i].value, target: new THREE.WebGLRenderTarget(size, size, { depthTexture: depth }), at: null, stale: true };
      });
    }

    /** The city changed within the box (min, max). */
    touch(min, max) {
      for (const m of this.maps) if (m.at && min[0] < m.at.x + m.half * 1.5 && max[0] > m.at.x - m.half * 1.5 && min[2] < m.at.z + m.half * 1.5 && max[2] > m.at.z - m.half * 1.5) m.stale = true;
    }

    /** Draws a map if one is due round the point `p`. `hide` are the objects that cast none; `wait`: only for a camera that has moved on, as more is still to come. */
    update(p, hide, wait) {
      const light = Rome.atmosphere.uniforms.uLightDir.value;
      if (light.y > 0.03 && light.dot(this.dir) < 0.99994) { // about half a degree
        this.dir.copy(light);
        for (const m of this.maps) m.turned = true;
      }
      const moved = (m) => (m.at ? Math.hypot(m.at.x - p.x, m.at.z - p.z) / m.half : 9), due = this.maps.filter((m) => moved(m) > 0.22 || m.turned || (m.stale && !wait)).sort((a, b) => moved(b) - moved(a))[0];
      if (!due) return;
      const first = !due.at;
      const { camera, half, size, target } = due, grain = (2 * half) / size;
      camera.position.copy(p).setY(20);
      camera.lookAt(camera.position.x - this.dir.x, camera.position.y - this.dir.y, camera.position.z - this.dir.z);
      camera.updateMatrixWorld();
      // In whole steps of the map, or the edges of the shadows would crawl.
      const x = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0), y = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1), o = camera.position;
      const dx = o.dot(x), dy = o.dot(y);
      o.addScaledVector(x, Math.round(dx / grain) * grain - dx).addScaledVector(y, Math.round(dy / grain) * grain - dy).addScaledVector(this.dir, 450);
      camera.updateMatrixWorld();
      const things = this.things, lit = things && things.visible, was = hide.map((h) => h.visible);
      hide.forEach((h) => { h.visible = false; });
      if (things) things.visible = false;
      this.scene.overrideMaterial = this.material;
      this.renderer.setRenderTarget(target);
      this.renderer.render(this.scene, camera);
      if (lit && half < 100) { // only the fine map shows things as small as these
        things.visible = true;
        const whole = things.userData.whole || (() => {});
        whole(true);
        this.scene.overrideMaterial = this.ofCopies;
        this.renderer.autoClear = false;
        const parts = this.scene.children.map((c) => c.visible);
        for (const c of this.scene.children) c.visible = c === things;
        this.renderer.render(this.scene, camera);
        whole(false);
        this.scene.children.forEach((c, i) => { c.visible = parts[i]; });
        this.renderer.autoClear = true;
      }
      if (things) things.visible = lit;
      this.renderer.setRenderTarget(null);
      this.scene.overrideMaterial = null;
      hide.forEach((h, i) => { h.visible = was[i]; });
      due.matrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(camera.projectionMatrix).multiply(camera.matrixWorldInverse);
      due.at = { x: p.x, z: p.z };
      due.stale = due.turned = false;
      if (first) this.update(p, hide, wait); // at the start all of them: a map that was never drawn cannot be read
    }
  };
})(window.Rome);
