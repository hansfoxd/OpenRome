/**
 * Birds: flocks wheeling over the Forum and the Tiber, drawn as one mesh in one draw call. A bird is two wing
 * triangles; where it is, which way it faces and how its wings beat are all functions of time worked out in the
 * vertex shader, so nothing is updated on the CPU. A flock circles a point (its `home`) on a slow loop, each bird
 * on its own radius, height and speed, with the loop itself drifting, so the flock breathes. Starlings and
 * pigeons over the Forum, gulls over the river: all are dark specks against the sky.
 *
 * Where the flocks circle is found in the plan, not typed in: the Forum is the middle of the landmarks of the
 * Forum Romanum (found by name below), the river places are points of the Tiber's banks (waters of type river)
 * spaced along the city. Birds fly by day and at dusk (starlings gathered at dusk over Rome) and go to roost at
 * night (`uBirds`, from the sky clock); they stay on the ground in rain. Colour from the palette, lit by the hour.
 *
 * Over the built-up city there are swifts besides: small parties that chase each other low over the roofs, in bursts of
 * wingbeats and long glides. When the sun has gone the same rows are bats, fewer, slower and jerky, until it is dark.
 * Grade D: nothing here is evidence.
 */
(function (Rome) {
  'use strict';

  const P = Rome.palette;

  const settings = {
    /** Landmarks whose middle is the Forum Romanum (by name). */
    forumNames: [/Saturni/, /Basilica Iulia/, /Basilica Aemilia/, /Curia/, /Rostra/, /Castoris/, /Vestae/, /Divi Iuli/],
    /** Flocks over the Forum, and over the river. Each has `birds` birds, and circles `radius` m round its home, `height` m above the ground. */
    forum: [{ birds: 36, radius: 70, height: 55, speed: 0.03 }, { birds: 22, radius: 45, height: 80, speed: 0.045 }],
    river: { count: 4, spacing: 600, birds: 14, radius: 90, height: 28, speed: 0.022 },
    /** Swifts and bats: metres between two parties over the built-up city, birds in one, metres round its place and over the ground, wing span. */
    low: { spacing: 150, birds: 6, radius: [32, 55], height: [22, 32], speed: 14, span: 0.55 },
    /** Wing span in metres (a little over life, so a flock reads at 100 m). */
    span: 0.85,
    /** Beats a second. A flock's `speed` is in turns of its loop a second at its own radius (0.03 on 70 m is about 13 m/s). */
    beat: 5,
  };

  const VERTEX = `
    attribute vec4 aHome;   // x, z, ground height, radius of the flock's loop
    attribute vec4 aBird;   // phase (0..1), angular speed (turns/s), height above ground, own radius factor
    attribute vec4 aFlap;   // which vertex of the bird (0 body, 1 left tip, 2 right tip, 3 tail; + 4: a swift or bat), wing phase, size, seed
    uniform float uTime;
    uniform float uBirds;
    uniform float uLow; // how many of the swifts or bats are out
    uniform float uBat; // 1: they are bats
    #include <fog_pars_vertex>
    vec3 low(float t) {
      float a = (aBird.x + aBird.y * t * (1.0 - 0.6 * uBat)) * 6.2831853, r = aHome.w * aBird.w;
      r *= 1.0 + 0.3 * sin(a * 2.0 + aFlap.w * 40.0) + 0.15 * sin(a * 5.0 + aHome.x);
      vec3 p = vec3(aHome.x + cos(a) * r, aHome.z + aBird.z + 5.0 * sin(a * 3.0 + aHome.y), aHome.y + sin(a) * r);
      vec3 jerk = vec3(sin(t * 3.7 + aFlap.y * 40.0), 0.8 * sin(t * 5.3 + aFlap.y * 70.0), cos(t * 4.3 + aFlap.y * 50.0));
      return p + jerk * uBat - vec3(0.0, 6.0 * uBat, 0.0);
    }
    void main() {
      if (aFlap.x > 3.5) {
        float v = aFlap.x - 4.0, size = aFlap.z * uLow * (1.0 - uBat * step(0.5, aFlap.y));
        vec3 at = low(uTime), fwd = normalize(low(uTime + 0.04) - at), side = normalize(vec3(-fwd.z, 0.0, fwd.x));
        side = normalize(side + vec3(0.0, sign(dot(side, at - vec3(aHome.x, at.y, aHome.y))) * 0.5 * (1.0 - uBat), 0.0)); // it leans into its turn
        float glide = smoothstep(-0.2, 0.3, sin(uTime * 2.3 + aFlap.y * 30.0)) * (1.0 - uBat);
        float flap = mix(sin(uTime * 38.0 + aFlap.y * 6.2831853), 0.15, glide);
        vec3 transformed = at;
        if (v > 2.5) transformed -= fwd * size * 0.42;
        else if (v < 0.5) transformed += fwd * size * 0.2;
        else transformed += side * (v < 1.5 ? -0.5 : 0.5) * size + vec3(0.0, flap * size * 0.25, 0.0) - fwd * size * 0.28 * (1.0 - uBat);
        gl_Position = projectionMatrix * viewMatrix * vec4(transformed, 1.0);
        #include <fog_vertex>
        return;
      }
      float turns = aBird.x + aBird.y * uTime;
      float a = turns * 6.2831853;
      float rad = aHome.w * aBird.w;
      // the loop drifts, so the flock does not retrace itself
      vec2 drift = vec2(sin(uTime * 0.021 + aFlap.w * 3.0), cos(uTime * 0.017 + aFlap.w * 5.0)) * aHome.w * 0.4;
      vec3 c = vec3(aHome.x + drift.x, aHome.z + aBird.z + sin(uTime * 0.3 + aBird.x * 20.0) * 3.0, aHome.y + drift.y);
      vec3 centre = c + vec3(cos(a) * rad, 0.0, sin(a) * rad);
      vec3 fwd = normalize(vec3(-sin(a), 0.03 * cos(uTime * 0.5 + aBird.x * 30.0), cos(a)));
      vec3 side = vec3(-fwd.z, 0.0, fwd.x);
      float flap = sin(uTime * ${settings.beat.toFixed(1)} * (0.8 + 0.4 * fract(aFlap.w * 7.0)) + aFlap.y * 6.2831853);
      float size = aFlap.z * uBirds;
      vec3 p = centre;
      if (aFlap.x > 2.5) p -= fwd * size * 0.55;
      else if (aFlap.x < 0.5) p += fwd * size * 0.25;
      else p += side * (aFlap.x < 1.5 ? -1.0 : 1.0) * size * 0.5 + vec3(0.0, flap * size * 0.28, 0.0) - fwd * size * 0.1;
      vec3 transformed = p;
      vec4 mv = viewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * mv;
      #include <fog_vertex>
    }`;

  const FRAGMENT = `
    uniform vec3 uColor;
    #include <fog_pars_fragment>
    void main() {
      gl_FragColor = vec4(uColor * max(uSkyLight, vec3(0.05)), 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      #include <fog_fragment>
    }`;

  class Birds {
    /** `plan` gives the places, `terrain` the ground under them. */
    constructor(plan, terrain) {
      this.homes = this._homes(plan, terrain);
      const c = new THREE.Color(P.bird);
      this.material = new THREE.ShaderMaterial({
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
          uTime: Rome.textures.time,
          uBirds: { value: 0 },
          uLow: { value: 0 },
          uBat: { value: 0 },
          uColor: { value: new THREE.Vector3(c.r, c.g, c.b) },
        }]),
        side: THREE.DoubleSide,
        fog: true,
      });
      this.material.uniforms.uTime = Rome.textures.time;
      this.object = new THREE.Mesh(this._geometry(), this.material);
      this.object.frustumCulled = false;
      this.object.raycast = () => {};
      this.object.userData.castShadow = false;
      this.object.userData.noFarShadow = true;
      this.object.visible = this.homes.length > 0;
    }

    /** { x, z, y, birds, radius, height, speed } for every flock. */
    _homes(plan, terrain) {
      const out = [];
      const y = (x, z) => terrain.heightAt(x, z);
      // the Forum: the middle of the named landmarks
      let sx = 0, sz = 0, n = 0;
      for (const l of plan.records('landmarks') || []) {
        if (!l.position || !settings.forumNames.some((re) => re.test(l.name || ''))) continue;
        sx += l.position[0]; sz += l.position[1]; n++;
      }
      if (n) for (const f of settings.forum) out.push(Object.assign({ x: sx / n, z: sz / n, y: y(sx / n, sz / n) }, f));
      // the river: bank points near the Forum, kept apart
      const R = settings.river;
      if (n) {
        const fx = sx / n, fz = sz / n;
        const pts = [];
        for (const r of plan.records('waters') || []) {
          if (r.type !== 'river' || !Array.isArray(r.polygon)) continue;
          for (const p of r.polygon) pts.push(p);
        }
        pts.sort((a, b) => Math.hypot(a[0] - fx, a[1] - fz) - Math.hypot(b[0] - fx, b[1] - fz));
        const chosen = [];
        for (const p of pts) {
          if (chosen.length >= R.count) break;
          if (chosen.every((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) > R.spacing)) chosen.push(p);
        }
        for (const p of chosen) out.push({ x: p[0], z: p[1], y: Math.max(y(p[0], p[1]), 0), birds: R.birds, radius: R.radius, height: R.height, speed: R.speed });
      }
      return out.concat(this._parties(plan, y));
    }

    /** The parties of swifts: one to every `spacing` m of the built-up city, over the highest ground of its loop. */
    _parties(plan, y) {
      const out = [], b = plan.bounds, S = settings.low, hash = Rome.emitters.hash, city = Rome.carts && Rome.carts.builtUp(plan);
      if (!b || !city) return out;
      const pick = ([p, q], h) => p + (q - p) * h;
      for (let i = 0; b.minX + i * S.spacing < b.maxX; i++) for (let j = 0; b.minZ + j * S.spacing < b.maxZ; j++) {
        const x = b.minX + (i + hash(i, j, 71)) * S.spacing, z = b.minZ + (j + hash(i, j, 72)) * S.spacing;
        if (city.dist(x, z) > 0) continue;
        const radius = pick(S.radius, hash(i, j, 73)), ground = Math.max(y(x, z), y(x + radius, z), y(x - radius, z), y(x, z + radius), y(x, z - radius));
        out.push({ low: true, x, z, y: ground, birds: S.birds, radius, height: pick(S.height, hash(i, j, 74)), speed: ((hash(i, j, 75) < 0.5 ? -1 : 1) * S.speed) / (radius * 6.2832), start: hash(i, j, 76) });
      }
      return out;
    }

    _geometry() {
      const total = this.homes.reduce((s, h) => s + h.birds, 0);
      const hash = Rome.emitters.hash;
      const home = new Float32Array(total * 4 * 4), bird = new Float32Array(total * 4 * 4), flap = new Float32Array(total * 4 * 4);
      const pos = new Float32Array(total * 4 * 3);
      const index = [];
      let b = 0, seed = 1;
      for (const h of this.homes) {
        for (let i = 0; i < h.birds; i++, b++, seed++) {
          if (h.low) { // a party keeps together: one speed, places close behind each other
            const row = [h.start + 0.09 * hash(seed, 1, 7), h.speed, h.height + 5 * hash(seed, 3, 7), 0.85 + 0.3 * hash(seed, 4, 7)];
            for (let v = 0; v < 4; v++) {
              home.set([h.x, h.z, h.y, h.radius], (b * 4 + v) * 4);
              bird.set(row, (b * 4 + v) * 4);
              flap.set([v + 4, hash(seed, 5, 7), settings.low.span * (0.9 + 0.2 * hash(seed, 6, 7)), h.start], (b * 4 + v) * 4);
            }
            index.push(b * 4, b * 4 + 1, b * 4 + 3, b * 4, b * 4 + 3, b * 4 + 2);
            continue;
          }
          const ph = hash(seed, 1, 7), sp = h.speed * (0.8 + 0.4 * hash(seed, 2, 7)) * (hash(seed, 9, 7) < 0.1 ? -1 : 1);
          const hh = h.height * (0.7 + 0.6 * hash(seed, 3, 7)), rf = 0.55 + 0.9 * hash(seed, 4, 7);
          const wp = hash(seed, 5, 7), size = 0.75 + 0.5 * hash(seed, 6, 7);
          for (let v = 0; v < 4; v++) {
            const o = (b * 4 + v) * 4;
            home.set([h.x, h.z, h.y, h.radius], o);
            bird.set([ph, sp / Math.max(rf, 0.4), hh, rf], o);
            flap.set([v, wp, settings.span * size, hash(seed, 8, 7)], o);
          }
          // body-tip, left wing tip, right wing tip, tail: two triangles share the body
          const k = b * 4;
          index.push(k, k + 1, k + 3, k, k + 3, k + 2);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('aHome', new THREE.BufferAttribute(home, 4));
      g.setAttribute('aBird', new THREE.BufferAttribute(bird, 4));
      g.setAttribute('aFlap', new THREE.BufferAttribute(flap, 4));
      g.setIndex(index);
      return g;
    }

    /** Once a frame: how many of the flocks are up, from the sky clock (daylight and dusk, not in rain). */
    frame(sky) {
      const dusk = Math.max(0, 1 - Math.abs(sky.sunElevation - 2) / 7); // a gathering at the end of the day
      const up = Math.min(1, (sky.daylight + dusk) * (1 - 0.95 * Math.min(1, sky.w.rain * 2)) * (sky.sunElevation > -6 ? 1 : 0));
      const u = this.material.uniforms, el = sky.sunElevation, dry = 1 - Math.min(1, sky.w.rain * 3);
      const between = (a, b) => Math.min(1, Math.max(0, (el - a) / (b - a)));
      u.uBirds.value = up > 0.02 ? up : 0;
      u.uBat.value = el < -1 ? 1 : 0; // the swifts are gone, and the bats not out yet, when they change over
      u.uLow.value = dry * (el < -1 ? between(-1.5, -4) * between(-15, -12) : between(-0.5, 2));
      this.object.visible = this.homes.length > 0 && (up > 0.02 || u.uLow.value > 0.01);
    }
  }

  Rome.Birds = Birds;
  Rome.birdSettings = settings;
})(window.Rome);
