/**
 * Ripples: what water does round somebody who is in it: rings that spread on its face, and drops thrown up. ecs/systems/wading.js says
 * where and when; this draws them, as two instanced meshes, so at most two draw calls, and none while nothing stirs.
 *
 * A ring is a band of twelve flat pieces that breaks up as it grows; a drop is a small four-sided splinter that flies up and falls back to the
 * face it came from. Each is written once, when it starts; the vertex shader works out the rest from its age.
 * Rows: aAt x y z and the moment it starts; aGo of a ring: its first radius, how far it grows, its life, how strong; of a drop: its speed and its size.
 * aRun of a ring: the current that carries it.
 */
(function (Rome) {
  'use strict';

  const settings = { rings: 36, drops: 150, gravity: 9.8, longest: 3.2 }; // `longest`: s after which all that was started is gone
  const SIDES = 12;

  const RING_VERTEX = `
    uniform float uNow;
    attribute vec4 aAt; attribute vec4 aGo; attribute vec2 aRun; attribute vec3 aBand; // angle, 0 the inner edge to 1 the outer, a number of the piece
    varying float vShow;
    #include <fog_pars_vertex>
    void main() {
      float age = uNow - aAt.w, k = clamp(age / aGo.z, 0.0, 1.0);
      float r = aGo.x + aGo.y * (1.0 - (1.0 - k) * (1.0 - k)), wide = (0.018 + 0.035 * aGo.w) * (1.0 - 0.6 * k) + 0.012;
      r = max(0.01, r + (aBand.y - 0.5) * wide * 2.0) * (1.0 + 0.05 * sin(aBand.x * 3.0 + aAt.w * 7.0));
      vShow = age < 0.0 || k >= 1.0 ? 0.0 : (1.0 - k) * aGo.w * (0.35 + 0.65 * step(k * 0.9, fract(aBand.z * 0.618 + aAt.w * 3.0)));
      vec3 transformed = aAt.xyz + vec3(cos(aBand.x) * r + aRun.x * age, 0.025, sin(aBand.x) * r + aRun.y * age);
      vShow *= smoothstep(0.3, 1.4, distance(cameraPosition, transformed)); // not across the whole picture for a swimmer
      vec4 mvPosition = viewMatrix * vec4(transformed, 1.0);
      gl_Position = vShow > 0.0 ? projectionMatrix * mvPosition : vec4(2.0, 2.0, 2.0, 1.0);
      #include <fog_vertex>
    }`;
  const RING_FRAGMENT = `
    uniform vec3 uColor;
    varying float vShow;
    #include <fog_pars_fragment>
    void main() {
      if (vShow < 0.01) discard;
      gl_FragColor = vec4(uColor * uSkyLight, min(vShow * 0.7, 0.8));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      #include <fog_fragment>
    }`;
  const DROP_VERTEX = `
    uniform float uNow;
    attribute vec4 aAt; attribute vec4 aGo;
    varying float vTone;
    #include <fog_pars_vertex>
    void main() {
      float age = uNow - aAt.w, y = aGo.y * age - ${(settings.gravity / 2).toFixed(2)} * age * age;
      float s = age < 0.0 || y < -0.02 ? 0.0 : aGo.w * smoothstep(0.35, 1.3, distance(cameraPosition, aAt.xyz + vec3(aGo.x * age, y, aGo.z * age))), turn = age * 9.0 + aAt.w * 40.0;
      vec3 q = vec3(position.x * cos(turn) + position.z * sin(turn), position.y * (1.0 + 0.05 * abs(aGo.y)), position.z * cos(turn) - position.x * sin(turn)) * s;
      vTone = 0.75 + 0.5 * step(0.0, position.y);
      vec3 transformed = aAt.xyz + vec3(aGo.x * age, y, aGo.z * age) + q;
      vec4 mvPosition = viewMatrix * vec4(transformed, 1.0);
      gl_Position = s > 0.0 ? projectionMatrix * mvPosition : vec4(2.0, 2.0, 2.0, 1.0);
      #include <fog_vertex>
    }`;
  const DROP_FRAGMENT = `
    uniform vec3 uColor;
    varying float vTone;
    #include <fog_pars_fragment>
    void main() {
      gl_FragColor = vec4(uColor * uSkyLight * vTone, 0.85);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      #include <fog_fragment>
    }`;

  class Ripples {
    constructor() {
      this.now = 0;
      this.last = -100; // when something was started last
      this.group = new THREE.Group();
      this.group.userData.noFarShadow = true;
      this.group.visible = false;
      const now = (this._now = { value: 0 }), foam = new THREE.Color(Rome.palette.river_foam), color = { value: new THREE.Vector3(foam.r, foam.g, foam.b) };
      const band = [], at = (i, e) => band.push((i / SIDES) * Math.PI * 2, e, i % SIDES);
      const piece = (i) => { const n = band.length; at(i, 0); at(i + 1, 1); at(i, 1); at(i, 0); at(i + 1, 0); at(i + 1, 1); for (let k = n + 2; k < band.length; k += 3) band[k] = i; };
      for (let i = 0; i < SIDES; i++) piece(i);
      const T = [[0, 0.9, 0], [0.45, -0.4, 0.25], [-0.45, -0.4, 0.25], [0, -0.4, -0.5]], drop = [[0, 2, 1], [0, 1, 3], [0, 3, 2], [1, 2, 3]].flatMap((f) => f.flatMap((v) => T[v]));
      this.rings = this._mesh(RING_VERTEX, RING_FRAGMENT, settings.rings, { aBand: band }, { aAt: 4, aGo: 4, aRun: 2 }, now, color);
      this.drops = this._mesh(DROP_VERTEX, DROP_FRAGMENT, settings.drops, { position: drop }, { aAt: 4, aGo: 4 }, now, color);
    }

    _mesh(vertexShader, fragmentShader, cap, fixed, each, now, color) {
      const g = new THREE.InstancedBufferGeometry(), rows = {};
      for (const k in fixed) g.setAttribute(k, new THREE.Float32BufferAttribute(fixed[k], 3));
      if (!fixed.position) g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(fixed.aBand.length), 3));
      for (const k in each) {
        const a = (rows[k] = new THREE.InstancedBufferAttribute(new Float32Array(cap * each[k]), each[k]));
        a.setUsage(THREE.DynamicDrawUsage);
        if (k === 'aAt') for (let i = 0; i < cap; i++) a.array[i * 4 + 3] = -100;
        g.setAttribute(k, a);
      }
      g.instanceCount = cap;
      const material = new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog]), fog: true, transparent: true, depthWrite: false, side: THREE.DoubleSide,
        polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      Rome.dryhull.keepOut(material);
      material.uniforms.uNow = now;
      material.uniforms.uColor = color;
      const mesh = new THREE.Mesh(g, material);
      mesh.frustumCulled = false;
      mesh.raycast = () => {};
      this.group.add(mesh);
      return { rows, cap, next: 0 };
    }

    _row(T, values) {
      const i = T.next;
      T.next = (i + 1) % T.cap;
      for (const k in values) { T.rows[k].array.set(values[k], i * T.rows[k].itemSize); T.rows[k].needsUpdate = true; }
      this.last = this.now;
    }

    /** A ring on the face of water at height y, that starts `size` m wide and grows by `grow` m in `life` s; `strong` 0 to 1; `run` [x, z] m/s of the current; `later` s from now. */
    ring(x, y, z, size, grow, life, strong, run, later = 0) {
      this._row(this.rings, { aAt: [x, y, z, this.now + later], aGo: [size, grow, life, strong], aRun: run || [0, 0] });
    }

    /** `n` drops thrown up from (x, z), up to `up` m/s high and `out` m/s to the sides, on top of the speed [x, z] of what threw them; `size` in m. */
    spray(x, y, z, n, up, out, size, speed) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * 6.2832, o = out * (0.3 + 0.7 * Math.random()), r = 0.12 + 0.1 * Math.random();
        this._row(this.drops, { aAt: [x + Math.cos(a) * r, y, z + Math.sin(a) * r, this.now + Math.random() * 0.05],
          aGo: [Math.cos(a) * o + speed[0], up * (0.45 + 0.55 * Math.random()), Math.sin(a) * o + speed[1], size * (0.6 + 0.8 * Math.random())] });
      }
    }

    frame(dt) {
      this.now += dt;
      this._now.value = this.now;
      this.group.visible = this.now - this.last < settings.longest;
    }
  }

  Rome.Ripples = Ripples;
})(window.Rome);
