/**
 * Lamplight: the light that lamps, torches and fires throw on what is round them: those set down as props
 * (render/props.js says which burn near the camera) and those of the city (render/particles.js). There are two kinds, and every lamp has one, the other or some of both:
 *
 *   real light  MOST lamps at a time light everything near them: walls, floors, statues and people, the side that is turned
 *               to the flame. It is worked out for every point of the picture, so only the nearest lamps have it, and none
 *               casts a shadow: it goes through a wall, which is why it reaches a few metres only.
 *   a pool      all the others have a soft round of light on the floor under them, and on the wall if they hang on one: one
 *               drawn object for all.
 *
 * The lamps that belong to the city (world/emitters.js: gates, shrines, inns, altars, baths) take part like the props. Those of
 * the shops do not: they light their own room, which is painted (render/textures.js).
 *
 * The number of real lights is a constant of the shaders, so nothing is compiled anew as they go from lamp to lamp. A lamp's
 * share of real light falls to nothing just before a nearer one takes its place, and its pool, worked out by the same
 * formula, grows by as much: nothing is seen to jump.
 *
 * The light is a patch of three.js's own lighting (`install`), so every lit material has it: buildings, ground, props, people,
 * carts and animals. Where no lamp burns near it costs one comparison.
 */
(function (Rome) {
  'use strict';

  const MOST = 16; // real lights the shaders have room for; `count` of them are used

  const settings = {
    light: 1.5, // brightness of a lamp of strength 1
    day: 0.6, // share of it left by day under the open sky, where the eye is used to the sun
    pool: 0.32, // how much light an ordinary floor throws back, for the pools
    range: [45, 60], // m from the eye over which real light fades out
    fade: 1.6, // m by which a lamp must be nearer than the first that has none, for its full share
    behind: 0.7, // how much further off a lamp counts for each metre it is behind the eye
    pools: [70, 110], // m over which the pools fade out
    pale: 0.12, // how far its colour is from that of the flame towards white
    flicker: 0.09,
    together: 1.2, // m within which lamps count as one
  };

  const V4 = () => new THREE.Vector4();
  const at = Array.from({ length: MOST }, V4), glow = Array.from({ length: MOST }, () => new THREE.Vector3());
  /** Shared by every material (render/atmosphere.js): where the lights are and one over the square of their reach, their colour, how many, and a sphere round them all. */
  const uniforms = { uLampAt: { value: at }, uLampGlow: { value: glow }, uLampCount: { value: 0 }, uLampRound: { value: V4() } };

  /** `romeLampFall`: what is left of the light at `d2` metres squared, `r` one over the reach squared; 0 at the reach. */
  const FALL = `
      float romeLampFall(float d2, float r) {
        float w = max(1.0 - d2 * r, 0.0);
        return w * w / (0.35 + d2);
      }
      /** The share of it a face takes that is turned by the cosine c to the lamp. A flame is not a point and walls throw light back, so
          the table a lamp stands on is lit too, but not the far side of a wall. */
      float romeLampFace(float c) { return max((c + 0.4) / 1.4, 0.0); }`;

  /** Adds the lamps to three.js's lighting. Call before any material is compiled, after the atmosphere is installed. */
  function install() {
    const chunk = THREE.ShaderChunk;
    chunk.fog_pars_fragment += `
      uniform vec4 uLampAt[${MOST}]; uniform vec3 uLampGlow[${MOST}]; uniform float uLampCount; uniform vec4 uLampRound;
      ${FALL}
      /** The lamplight at world point p on a face that looks along n. */
      vec3 romeLamps(vec3 p, vec3 n) {
        vec3 sum = vec3(0.0), off = p - uLampRound.xyz;
        if (uLampCount < 0.5 || dot(off, off) > uLampRound.w) return sum;
        int count = int(uLampCount + 0.5);
        for (int i = 0; i < ${MOST}; i++) {
          if (i >= count) break;
          vec3 d = uLampAt[i].xyz - p;
          float d2 = dot(d, d);
          if (d2 * uLampAt[i].w >= 1.0) continue;
          sum += uLampGlow[i] * romeLampFall(d2, uLampAt[i].w) * romeLampFace(dot(n, d) * inversesqrt(d2 + 1e-4));
        }
        return sum;
      }`;
    // Lamplight goes with what a surface gives off, since the shade of clouds and walls (render/textures.js) is taken from the rest.
    chunk.lights_fragment_end += `
      #ifdef USE_FOG
        totalEmissiveRadiance += diffuseColor.rgb * romeLamps(vFogWorld, inverseTransformDirection(normal, viewMatrix));
      #endif`;
  }

  // ------------------------------------------------------------------ the pools

  const POOLS = 256;

  /** Of the light: paler than the flame itself. */
  const colour = () => new THREE.Color(Rome.palette.lampGlow).lerp(new THREE.Color(1, 1, 1), settings.pale);

  function poolMesh() {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, -1, 0, 1, 1, 0, 1, 1, 0, -1], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    for (const [name, size] of [['aAt', 4], ['aLie', 4], ['aGlow', 1]]) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(POOLS * size), size).setUsage(THREE.DynamicDrawUsage));
    g.instanceCount = 0;
    const c = colour();
    const material = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Vector3(c.r, c.g, c.b).multiplyScalar(settings.pool) } },
      vertexShader: `
        attribute vec4 aAt;  // the middle on the floor or the wall, and how far the flame is from it
        attribute vec4 aLie; // the way the floor or the wall looks, one over the square of the reach
        attribute float aGlow;
        varying vec2 vOff; varying vec3 vLamp;
        void main() {
          vOff = position.xz * sqrt(max(1.0 / aLie.w - aAt.w * aAt.w, 0.0));
          vLamp = vec3(aAt.w, aLie.w, aGlow);
          vec3 n = aLie.xyz, a = normalize(abs(n.y) > 0.5 ? vec3(n.y, -n.x, 0.0) : vec3(n.z, 0.0, -n.x)), b = cross(a, n);
          gl_Position = projectionMatrix * viewMatrix * vec4(aAt.xyz + a * vOff.x + b * vOff.y + n * 0.03, 1.0);
        }`,
      fragmentShader: `
        uniform vec3 uColor; varying vec2 vOff; varying vec3 vLamp;
        ${FALL}
        void main() {
          float d2 = dot(vOff, vOff) + vLamp.x * vLamp.x;
          gl_FragColor = vec4(uColor * vLamp.z * romeLampFall(d2, vLamp.y) * romeLampFace(vLamp.x * inversesqrt(d2 + 1e-4)), 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(g, material);
    mesh.frustumCulled = false;
    mesh.raycast = () => {};
    mesh.userData.noFarShadow = true;
    mesh.userData.castShadow = false;
    mesh.visible = false;
    return mesh;
  }

  const ease = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

  /** m that the light of a lamp of strength `s` reaches. */
  const reachOf = (s) => 5 + 4 * Math.sqrt(s);

  class Lamplight {
    /** `field`: the PropField, whose `lamps` burn near the camera; `particles`: has the lamps of the city. */
    constructor(field, particles) {
      this.field = field;
      this.particles = particles;
      this.count = MOST; // real lights at most (ui/quality.js)
      this.pools = poolMesh();
      this._from = []; // the lists that `_lamps` was made of
      this._lamps = [];
      this._reaches = [];
      this._colour = colour().toArray();
      this._dir = new THREE.Vector3();
    }

    /** Lamps that hang or stand close together, as one. */
    _gather(list) {
      const out = [], near = settings.together * settings.together;
      for (const l of list) {
        const m = out.find((o) => (o.x - l.x) ** 2 + (o.y - l.y) ** 2 + (o.z - l.z) ** 2 < near && o.dusk === l.dusk);
        if (!m) { out.push({ x: l.x, y: l.y, z: l.z, s: l.s, dusk: l.dusk, of: l, d: 0, w: 0 }); continue; }
        const k = l.s / (l.s + m.s);
        m.x += (l.x - m.x) * k; m.y += (l.y - m.y) * k; m.z += (l.z - m.z) * k;
        m.s = Math.min(3, m.s + l.s);
      }
      return out;
    }

    /** Once a frame, after the camera and the clock have moved. */
    update(camera) {
      const eye = camera.position, city = this.particles.lampsNear(eye, this.field.reachOfLamps), props = this.field.lamps;
      if (this._from[0] !== props || this._from[1] !== city) {
        this._from = [props, city];
        this._lamps = this._gather(props.concat(city));
      }
      const lamps = this._lamps, S = settings, round = uniforms.uLampRound.value;
      uniforms.uLampCount.value = 0;
      this.pools.visible = false;
      if (!lamps.length) return;
      const dark = Rome.atmosphere.uniforms.uShopLamp.value; // those lit at dusk burn as long as the lamps of the shops
      const dir = camera.getWorldDirection(this._dir);
      for (const l of lamps) {
        const x = l.x - eye.x, y = l.y - eye.y, z = l.z - eye.z;
        l.far = Math.hypot(x, y, z);
        l.d = l.dusk && dark < 0.01 ? Infinity : l.far + S.behind * Math.max(0, -(x * dir.x + y * dir.y + z * dir.z));
      }
      lamps.sort((a, b) => a.d - b.d);
      const next = lamps.length > this.count ? lamps[this.count].d : Infinity, t = Rome.clock.t;
      const reaches = this._reaches;
      let n = 0, pools = 0;
      const { aAt: A, aLie: L, aGlow: G } = this.pools.geometry.attributes;
      const pool = (x, y, z, h, nx, ny, nz, reach, glow) => {
        if (pools >= POOLS) return;
        A.setXYZW(pools, x, y, z, h);
        L.setXYZW(pools, nx, ny, nz, 1 / (reach * reach));
        G.setX(pools++, glow);
      };
      for (const l of lamps) {
        if (l.d === Infinity) break;
        const seed = l.x * 3.1 + l.z * 1.7;
        const f = this.field.floorUnder(l.of, l.far);
        const s = l.s * S.light * (l.dusk ? dark : f && f.roofed ? 1 : S.day + (1 - S.day) * dark) * (1 + S.flicker * (Math.sin(t * 9.3 + seed) * Math.sin(t * 3.7 + seed * 2.3) + 0.5 * Math.sin(t * 17 + seed * 5)));
        const w = n < this.count ? ease(0, S.fade, next - l.d) * (1 - ease(S.range[0], S.range[1], l.far)) : 0, reach = reachOf(l.s);
        if (w > 0.002) {
          at[n].set(l.x, l.y, l.z, 1 / (reach * reach));
          glow[n].fromArray(this._colour).multiplyScalar(s * w);
          reaches[n++] = reach;
        }
        const p = (1 - w) * (1 - ease(S.pools[0], S.pools[1], l.far));
        if (p < 0.01) continue;
        if (f && l.y - f.y < reach * 0.95) {
          const k = 1 / Math.hypot(f.dx, 1, f.dz);
          pool(l.x, f.y, l.z, Math.max(0.15, l.y - f.y), -f.dx * k, k, -f.dz * k, reach, s * p);
        }
        const w0 = l.of.wall; // a small one there, since a wall may end
        if (w0) pool(l.x - w0[0] * w0[2], l.y, l.z - w0[1] * w0[2], w0[2], w0[0], 0, w0[1], Math.min(3.6, reach), s * p);
      }
      if (pools) {
        A.needsUpdate = L.needsUpdate = G.needsUpdate = true;
        this.pools.geometry.instanceCount = pools;
        this.pools.visible = true;
      }
      if (!n) return;
      // the sphere round all of them, so that the rest of the picture is done with one look
      let x = 0, y = 0, z = 0, r = 0;
      for (let i = 0; i < n; i++) { x += at[i].x / n; y += at[i].y / n; z += at[i].z / n; }
      for (let i = 0; i < n; i++) r = Math.max(r, Math.hypot(at[i].x - x, at[i].y - y, at[i].z - z) + reaches[i]);
      round.set(x, y, z, r * r);
      uniforms.uLampCount.value = n;
    }
  }

  Rome.lamplight = { install, uniforms, settings, MOST };
  Rome.Lamplight = Lamplight;
})(window.Rome);
