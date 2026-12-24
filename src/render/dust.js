/**
 * Dust: what the wheels and hooves of the carts raise on a dry road. Thick on earth and
 * gravel, thin on the paved roads outside the city, where the verges blow over the stones; none in the paved streets and none in the wet.
 *
 * A puff is written once, where a cart is (`puff`), into a ring of `settings.cap`; how it grows, drifts and fades is worked out in
 * the vertex shader from its age. One draw call, and nothing at all while no cart near by raises any.
 */
(function (Rome) {
  'use strict';

  const settings = { cap: 220, range: 130, every: 0.24, life: 4.5, size: [0.35, 1.5], rise: 0.5, alpha: 0.5 };

  const VERTEX = `
    attribute vec4 aPuff; // where and when
    attribute vec2 aHow;  // how thick, and a number of its own
    uniform float uTime;
    uniform vec2 uWind;
    varying vec2 vAt;
    varying float vAlpha;
    #include <fog_pars_vertex>
    void main() {
      float tau = uTime - aPuff.w, a = tau / ${settings.life.toFixed(2)};
      vAt = position.xy;
      if (a < 0.0 || a >= 1.0 || aHow.x <= 0.0) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); vAlpha = 0.0; return; }
      float g = 1.0 - (1.0 - a) * (1.0 - a);
      vec3 p = aPuff.xyz + vec3(uWind.x * tau * 0.45, ${settings.rise.toFixed(2)} * g, uWind.y * tau * 0.45);
      p.xz += vec2(sin(aHow.y * 40.0), cos(aHow.y * 31.0)) * 0.5 * g;
      float size = mix(${settings.size[0].toFixed(2)}, ${settings.size[1].toFixed(2)}, g) * (0.8 + 0.4 * fract(aHow.y * 7.0));
      p.y += size * 0.35;
      vec3 transformed = p;
      #include <fog_vertex>
      vec4 mv = viewMatrix * vec4(p, 1.0);
      mv.xy += position.xy * vec2(size, size * 0.75);
      gl_Position = projectionMatrix * mv;
      vAlpha = ${settings.alpha.toFixed(2)} * aHow.x * smoothstep(0.0, 0.08, a) * (1.0 - a) * smoothstep(1.0, 5.0, -mv.z);
    }`;
  const FRAGMENT = `
    uniform vec3 uDust;
    varying vec2 vAt;
    varying float vAlpha;
    #include <fog_pars_fragment>
    void main() {
      float r = 1.0 - dot(vAt, vAt);
      if (r <= 0.0 || vAlpha <= 0.003) discard;
      gl_FragColor = vec4(uDust * uSkyLight, vAlpha * r * r);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      #include <fog_fragment>
    }`;

  class Dust {
    constructor() {
      const g = this.geometry = new THREE.InstancedBufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
      g.setIndex([0, 1, 2, 0, 2, 3]);
      this.at = new THREE.InstancedBufferAttribute(new Float32Array(settings.cap * 4).fill(-1e6), 4);
      this.how = new THREE.InstancedBufferAttribute(new Float32Array(settings.cap * 2), 2);
      for (const a of [this.at, this.how]) a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute('aPuff', this.at);
      g.setAttribute('aHow', this.how);
      g.instanceCount = settings.cap;
      const c = new THREE.Color(Rome.palette.dust);
      this.material = new THREE.ShaderMaterial({
        vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, fog: true,
        uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uDust: { value: new THREE.Vector3(c.r, c.g, c.b) } }]),
      });
      this.material.uniforms.uTime = Rome.textures.time;
      this.material.uniforms.uWind = Rome.textures.wind;
      const m = this.mesh = new THREE.Mesh(g, this.material);
      m.frustumCulled = false;
      m.visible = false;
      m.raycast = () => {};
      m.userData.castShadow = false;
      this.i = 0;
      this.last = -1e9;
    }

    /** A puff of thickness `k` (0 to 1) at (x, y, z), raised at time `now`. */
    puff(x, y, z, k, now) {
      const i = this.i;
      this.i = (i + 1) % settings.cap;
      this.at.setXYZW(i, x, y, z, now);
      this.how.setXY(i, k, (i * 0.618) % 1);
      this.at.needsUpdate = this.how.needsUpdate = true;
      this.last = now;
    }

    /** Raises the dust of the carts `items` (render/vehicles.js) near the camera. */
    frame(items, cam, now) {
      const wet = Rome.sky && Rome.sky.wet > 0.15;
      if (!wet) for (const it of items) {
        const s = it.seg;
        if (!it.dust || s[7] <= 0 || now < s[3] || (it.puffed && now - it.puffed < settings.every && now >= it.puffed)) continue;
        const u = Math.min(1, (now - s[3]) / s[7]), dx = s[4] - s[0], dz = s[6] - s[2], l = Math.hypot(dx, dz) || 1, side = (this.i & 1 ? 0.75 : -0.75);
        const x = s[0] + dx * u, y = s[1] + (s[5] - s[1]) * u, z = s[2] + dz * u;
        if (Math.hypot(x - cam.x, z - cam.z) > settings.range) continue;
        it.puffed = now;
        this.puff(x - (dx / l) * 0.7 - (dz / l) * side, y + 0.05, z - (dz / l) * 0.7 + (dx / l) * side, it.dust, now);
      }
      this.mesh.visible = now - this.last < settings.life && now >= this.last;
    }
  }

  Rome.Dust = Dust;
  Dust.settings = settings;
})(window.Rome);
