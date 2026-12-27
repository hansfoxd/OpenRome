/**
 * What moves and sounds in the city of the phone page: the people, smoke, falling water, birds, rain, the writing on the walls
 * with its translations, and the sound. All of it is drawn and played by the game's own files (render/crowd.js, particles.js,
 * smoke.js, birds.js, rain.js, writing.js, audio/ and ecs/systems/audio.js). Here is only what feeds them: what
 * tools/mobile/pack.js wrote of each tile into data/l*.js, brought in round the camera.
 *
 * The people walk to and fro on the ways that the game's generator gave them; they do not talk, shop or make way for carts. Those in the furnished rooms,
 * and the doors and what is at the windows of these tiles, are drawn by things.js.
 */
(function (Rome) {
  'use strict';

  const phone = Rome.phone;
  const REACH = 380; // m round the camera within which the tiles are alive: smoke is seen that far
  const STREETS = 240; // m within which their people are out
  const HOLD = 1.2; // a tile is let go only this much further out
  const FINE = 0.04; // m: the unit of the ways (tools/mobile/gather.js)
  const ROOFS = 128; // squares of the map to a side of the picture of the roofs round the camera
  const ROOMS = 120; // of the people there can be, those kept for the rooms of the buildings (things.js)
  const WINDOWS = Object.keys(Rome.livedin.KINDS); // the things at the windows, as tools/mobile/gather.js numbers them
  const NEAR_SOLID = 38; // m within which walls are known, so that a text behind one is not read out

  Object.assign(Rome.crowdSettings, { cap: 1020, near: { radius: 30, cap: 80 }, mid: { radius: 120, cap: 500 }, far: { radius: 250, cap: 700 }, repack: 0.3, eventsPerFrame: 40 });
  Rome.crowdSettings.low.boost = 1.4;
  Rome.crowdSettings.lanterns.cap = 120;

  /** One of the people of a tile: they walk along the places of their way and back, and stand where the game lets them stand. */
  class Stroller {
    constructor(row, way, speed) {
      Object.assign(this, row, { way, speed, at: 0, step: 1, stood: false });
    }

    /** Somewhere on the way, so that they do not all set out together. */
    start(now) {
      this.at = Math.floor(Math.random() * this.way.length);
      if (Math.random() < 0.5) this.step = -1;
      return this.next(now - Math.random());
    }

    next(t) {
      const { way } = this, p = way[this.at];
      if (way.length < 2) return this._stand(p, t, 60 + 60 * Math.random());
      if (!this.stood && p[3]) { this.stood = true; return this._stand(p, t, p[3]); }
      this.stood = false;
      if (this.at + this.step < 0 || this.at + this.step >= way.length) this.step = -this.step;
      const q = way[(this.at += this.step)], long = Math.max(0.2, Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) / this.speed);
      return { seg: [p[0], p[1], p[2], t, q[0], q[1], q[2], long], at: t + long };
    }

    _stand(p, t, long) { return { seg: [p[0], p[1], p[2], t, p[0] + Math.sin(p[4]), p[1], p[2] + Math.cos(p[4]), 0], at: t + long }; }
  }

  /** The people of an unpacked tile. */
  function strollers({ head, bin }) {
    const { n, m, o } = head, who = (i, k) => bin[head.who + k * n + i], out = [];
    const xyz = [0, 1, 2].map((k) => {
      const a = new Float32Array(m), from = head.way + k * 2 * m;
      for (let one = 0, i = 0; one < n; one++) { // the way of each of them is counted from the middle of the tile again
        for (let v = 0, end = i + who(one, 15); i < end; i++) { v = ((v + bin[from + i] + (bin[from + m + i] << 8)) << 16) >> 16; a[i] = o[k] + v * FINE; }
      }
      return a;
    });
    for (let i = 0, at = 0; i < n; i++) {
      const way = [], lit = who(i, 13);
      for (let k = who(i, 15); k > 0; k--, at++) way.push([xyz[0][at], xyz[1][at], xyz[2][at], bin[head.way + 6 * m + at] / 2, (bin[head.way + 7 * m + at] / 256) * 6.2832]);
      out.push(new Stroller({
        look: [who(i, 0), who(i, 1) - 1, who(i, 2), who(i, 3) / 200], misc: [Math.random() * 6.28, who(i, 4), who(i, 5) - 2, who(i, 6)],
        dress: [who(i, 7), who(i, 8), who(i, 9), who(i, 10) + (who(i, 11) << 8)], rank: who(i, 12) === 255 ? undefined : who(i, 12) / 254, lantern: lit === 2 ? 'torch' : !!lit,
      }, way, who(i, 14) / 100));
    }
    return out;
  }

  /** A dark spot under each of the people close by: the maps of the shadows leave them out, as they move. */
  function spots(near, uniforms) {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, -1, 0, 1, 1, 0, 1, 1, 0, -1], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    for (const k of ['aSeg1', 'aSeg2', 'aShove']) g.setAttribute(k, near.geometry.getAttribute(k));
    const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { uTime: uniforms.uTime, uBlend: uniforms.uBlend }, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6,
      vertexShader: `attribute vec4 aSeg1, aSeg2, aShove; uniform float uTime, uBlend; varying vec2 vAt;
        void main() {
          vAt = position.xz;
          vec3 p = mix(aSeg1.xyz, aSeg2.xyz, aSeg2.w > 0.0 ? clamp((uTime - aSeg1.w) / aSeg2.w, 0.0, 1.0) : 0.0) + vec3(position.x * 0.42, 0.04, position.z * 0.42);
          p.xz += mix(aShove.xy, aShove.zw, uBlend);
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: 'varying vec2 vAt; void main() { gl_FragColor = vec4(0.0, 0.0, 0.0, 0.5 * (1.0 - smoothstep(0.1, 1.0, length(vAt)))); }',
    }));
    mesh.frustumCulled = false;
    mesh.onBeforeRender = () => { g.instanceCount = near.geometry.instanceCount; };
    g.instanceCount = 1;
    return mesh;
  }

  /** The roofs round the camera as render/openness.js draws them, for smoke and rain; taken from the heights of the map. */
  class Roofs {
    constructor(M, tall) {
      Object.assign(this, { M, tall, at: null, depth: new Float32Array(ROOFS * ROOFS) });
      const t = new THREE.DataTexture(this.depth, ROOFS, ROOFS, THREE.RedFormat, THREE.FloatType);
      this.heightTarget = { depthTexture: t };
      this.box = { value: new THREE.Vector4(0, 0, 1 / (ROOFS * M.cell), 0) };
    }

    follow(p) {
      const { M, tall, depth, at } = this;
      if (at && Math.max(Math.abs(at[0] - p.x), Math.abs(at[1] - p.z)) < 0.12 * ROOFS * M.cell) return;
      const i0 = Math.round((p.x - M.x0) / M.cell) - ROOFS / 2, j0 = Math.round((p.z - M.z0) / M.cell) - ROOFS / 2;
      for (let j = 0; j < ROOFS; j++) {
        const y = j0 + ROOFS - 1 - j; // the picture has north at the top
        for (let i = 0; i < ROOFS; i++) { const x = i0 + i; depth[j * ROOFS + i] = x < 0 || y < 0 || x >= M.W || y >= M.H ? 1 : (Rome.Openness.TOP - tall[y * M.W + x] * M.step) / Rome.Openness.DEPTH; }
      }
      this.heightTarget.depthTexture.needsUpdate = true;
      this.at = [M.x0 + (i0 + ROOFS / 2) * M.cell, M.z0 + (j0 + ROOFS / 2) * M.cell];
      this.box.value.set(this.at[0], this.at[1], 1 / (ROOFS * M.cell), 1);
    }
  }

  /** The English of an inscription under the dot in the middle, over its letters: the game's strip, told by the texts of the tiles what is there. */
  class Reader extends Rome.systems.TranslationSystem {
    constructor(life, canvas) {
      const { camera } = life;
      super({ canvas, input: { locked: false }, render: { camera, frame: { x: 0, y: 0, w: 1, h: 1 }, metresPerPixel: (d) => (2 * d * Math.tan((camera.fov * Math.PI) / 360)) / innerHeight } });
      this.life = life;
      this._ray = new THREE.Vector3();
    }

    _panels() { return []; }

    /** The text that the middle of the view lies on, or null. */
    _aimed(dt) {
      this._wait -= dt;
      if (this._wait > 0) return this._free;
      this._wait = 0.15;
      Object.assign(this.render.frame, { w: innerWidth, h: innerHeight });
      const o = this.life.camera.position, d = this.life.camera.getWorldDirection(this._ray);
      let best = null, far = 110;
      for (const list of this.life.texts.values()) for (const t of list) {
        const F = t.field, [a, b] = F.top, c = F.bottom[0];
        if (Math.abs(a[0] - o.x) > far + 20 || Math.abs(a[2] - o.z) > far + 20) continue;
        const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
        const n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], down = n[0] * d.x + n[1] * d.y + n[2] * d.z;
        if (Math.abs(down) < 1e-9) continue;
        const s = (n[0] * (a[0] - o.x) + n[1] * (a[1] - o.y) + n[2] * (a[2] - o.z)) / down;
        if (s < 0.3 || s > far) continue;
        const p = [o.x + d.x * s - a[0], o.y + d.y * s - a[1], o.z + d.z * s - a[2]], along = (v) => (p[0] * v[0] + p[1] * v[1] + p[2] * v[2]) / Math.hypot(...v), more = 0.15 + s * 0.012; // a thumb is no mouse
        const u = along(e), v = along(f);
        if (u < -more || u > Math.hypot(...e) + more || v < -more || v > Math.hypot(...f) + more) continue;
        if (s < NEAR_SOLID && s > 1.5 && !this.life.solids.clear(o.x, o.y, o.z, o.x + d.x * (s - 0.8), o.y + d.y * (s - 0.8), o.z + d.z * (s - 0.8))) continue;
        best = t;
        far = s;
      }
      return (this._free = best);
    }
  }

  const field = (t) => ({ top: t.top, bottom: t.low, out: t.out, letter: t.letter });

  phone.Life = class {
    /** `page`: { scene, camera, renderer, canvas, head, shared, tall, solids, high, me }. */
    constructor(page) {
      Object.assign(this, page);
      const { head, scene, shared, tall, me } = this;
      this.tiles = new Map(); // name -> { unpacked, people, streets }
      this.asked = new Set();
      this.texts = new Map(); // tile -> its texts with an English one
      this.texts.set('', head.carved.map((t, i) => ({ id: 'carved' + i, en: t.en, field: field(t) })));
      this.on = true;
      this.share = 1; // of the people, less on a device that has to work hard
      this._scan = 0;
      this.quarters = [];

      this.roofs = new Roofs(head.map, tall);
      this.crowd = new Rome.Crowd();
      phone.shaded(this.crowd.near.mesh.material, shared, '#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.directDiffuse *= phoneSun;');
      phone.shaded(this.crowd.mid.material, shared, 't.g * uLight', 't.g * uLight * mix(0.55, 1.0, phoneSun)');
      phone.shaded(this.crowd.far.material, shared, 'vCol * 0.9', 'vCol * 0.9 * mix(0.55, 1.0, phoneSun)');
      this.people = new THREE.Group();
      this.people.add(this.crowd.group, spots(this.crowd.near, this.crowd.uniforms));
      this.particles = new Rome.Particles();
      Rome.Birds.prototype._homes = () => head.flocks;
      this.birds = new Rome.Birds();
      this.rain = new Rome.Rain(this.roofs);
      this.writing = new Rome.WritingField();
      // They darken what is on the screen already, here after the film curve and in the game before it.
      for (const m of [this.writing.letters.material, this.writing.art.mesh.material]) m.fragmentShader = m.fragmentShader.replace(/gl_FragColor = vec4\((.*), 1\.0\);/, 'gl_FragColor = vec4(pow($1, vec3(0.45)), 1.0);');
      this.all = new THREE.Group();
      this.all.add(this.people, this.particles.object, this.birds.object, this.rain.object, this.writing.mesh);
      scene.add(this.all);
      this.reader = new Reader(this, this.canvas);

      // ---- what the sound asks for ----
      Rome.errands = { chunks: new Map(), nearest(t, x, z, reach) { let best = null; for (const c of this.chunks.values()) for (const s of c.spots) { const d = s.t === t ? Math.hypot(s.x - x, s.z - z) : Infinity; if (d < reach && (!best || d < best.d)) best = { s, d }; } return best; } };
      Rome.quarters.at = () => Rome.quarters.CHARACTERS[this.here ? this.here.quarter : ''] || Rome.quarters.of(null);
      const life = this;
      this.audio = new Rome.Audio();
      this.music = new Rome.Music(this.audio);
      this.system = new Rome.systems.AudioSystem({
        audio: this.audio, music: this.music, particles: this.particles, crowd: this.crowd, player: 1, collision: this.solids, terrain: me.terrain,
        plan: { config: {}, records: (kind) => (kind === 'waters' ? head.rivers : kind === 'landmarks' ? head.halls : []) }, regionTrack: { get current() { return life.here; } },
      });
      this.system._ground = ({ x, z }) => this.ground(x, z);
    }

    /** What the feet are on at (x, z): a floor, or one of the kinds of ground of the map (plan/schema.js). */
    ground(x, z) {
      const land = this.me.terrain;
      if (land.covered(x, z) || this.solids.groundAt(x, z, this.camera.position.y) > land.heightAt(x, z) - 0.02) return 'stone'; // a floor, or paving that is part of the city
      const M = this.head.map, i = Math.floor((x - M.x0) / M.cell), j = Math.floor((z - M.z0) / M.cell), t = i < 0 || j < 0 || i >= M.W || j >= M.H ? 0 : this.kinds[j * M.W + i], kind = this.head.types[t];
      return t === this.head.own ? 'stone' : t < 2 || !kind || /trampled|worn|mud|sand|silt|plough|soil|straw|ash/.test(kind[0]) ? 'earth' : kind[0] === 'pasture' ? 'grass' : 'stone';
    }

    /** People in the streets, or none at all, and no work for them either. */
    setPeople(on) {
      this.on = on;
      this.people.visible = on;
      if (!on) for (const t of this.tiles.values()) this._home(t);
      this._scan = 0;
    }

    /** Fewer people, for a device that is slow. Returns false when there are few already. */
    ease() {
      if (!this.on || this.share < 0.3) return false;
      this.share *= 0.6;
      this.crowd.setQuality(this.share, 0.5 + 0.5 * this.share);
      return true;
    }

    /** Is there anything under someone at `at`, or at least beside them, as on the edge of a stair? */
    _footed([x, y, z]) {
      const { tall, head: { map: M } } = this, i = Math.floor((x - M.x0) / M.cell), j = Math.floor((z - M.z0) / M.cell);
      return [0, 1, -1, M.W, -M.W].some((d) => tall[j * M.W + i + d] * M.step > y - 0.9);
    }

    _home(t) { if (t.streets) { this.crowd.dropChunk(t.name); t.streets = false; } }

    _drop(t) {
      this._home(t);
      this.tiles.delete(t.name);
      this.texts.delete(t.name);
      for (const p of t.head.parts) { this.particles.remove(p.key); Rome.errands.chunks.delete(p.key); Rome.doors.store.remove(p.key); Rome.livedin.store.remove(p.key); if (p.texts.length) Rome.writing.store.remove(p.key); }
    }

    _take(name, { head, bin }) {
      const t = { name, head, bin, at: head.o, streets: false }, texts = [];
      this.tiles.set(name, t);
      for (const p of head.parts) {
        this.particles.set(p.key, p.emit);
        if (p.spots.length) Rome.errands.chunks.set(p.key, { spots: p.spots.map(([k, kind, x, y, z, dx, dz, late]) => ({ t: k, kind, x, y, z, dx, dz, late: !!late })) });
        Rome.doors.store.set(p.key, p.doors);
        if (p.things.length) {
          const S = Rome.livedin.store, out = p.things.map((v) => [v[0], ...v.slice(1).map((n) => n / 100)]);
          S.chunks.set(p.key, { x: p.at[0], z: p.at[1], things: out.map(([kind, x, y, z, a, sx, sy, r0, r1]) => ({ kind: WINDOWS[kind], x, y, z, ox: Math.sin(a), oz: Math.cos(a), sx, sy, roll: [r0, r1], goal: -1, s: 0 })) });
          S.turn++;
        }
        if (p.texts.length) {
          Rome.writing.store.set(p.key, p.texts);
          p.texts.forEach((x, i) => { const id = 'writing:' + p.key + ':' + i; if (x.entry.en && x.entry.k !== 'p') texts.push({ id, en: x.entry.en, field: Rome.writing.fieldOf(id) }); });
        }
        p.shrines.forEach((x, i) => texts.push({ id: 'shrine:' + p.key + i, en: x.en, field: field(x) }));
      }
      if (texts.length) this.texts.set(name, texts);
    }

    /** Brings in and lets go what is due round the camera, one tile at a time. */
    async _choose() {
      const T = window.ROME_TILES, p = this.camera.position, off = (at) => Math.hypot(at[0] - p.x, (at[1] - p.y) * 0.8, at[2] - p.z);
      for (const t of this.tiles.values()) if (off(t.at) > REACH * HOLD) this._drop(t);
      const near = [...this.tiles.values()].map((t) => [off(t.at), t]).sort((a, b) => a[0] - b[0]);
      this.here = null;
      if (near.length) for (const q of near[0][1].head.parts) if (!this.here || Math.hypot(q.at[0] - p.x, q.at[1] - p.z) < Math.hypot(this.here.at[0] - p.x, this.here.at[1] - p.z)) this.here = q;
      if (this.on) {
        // The nearest first, until the streets are full: whoever is farthest makes room.
        let room = (Rome.crowdSettings.cap - ROOMS) * this.share, put = 0;
        for (const [d, t] of near) {
          const fits = d < STREETS * (t.streets ? HOLD : 1) && room >= t.head.n * (t.streets ? 0.7 : 1);
          room -= fits ? t.head.n : 0;
          if (t.streets && !fits) this._home(t);
          else if (!t.streets && fits && put < 2 && t.head.n) { put++; t.streets = true; for (const one of t.people || (t.people = strollers(t).filter((p) => p.way.every(this._footed, this)))) if (!this.crowd.add(t.name, one, Rome.clock.t)) break; }
        }
      }
      if (this.asked.size > 1) return;
      let next = null, far = REACH;
      for (const name in T.life) { const d = off(T.life[name]); if (d < far && !this.tiles.has(name) && !this.asked.has(name)) { far = d; next = name; } }
      if (!next) return;
      this.asked.add(next);
      const [c, r] = next.split('_').map(Number), G = T.group.life;
      try { this._take(next, await phone.part('l' + next, 'l' + Math.floor(c / G) + '_' + Math.floor(r / G))); } catch (e) { console.warn(e.message); await new Promise((go) => setTimeout(go, 8000)); }
      this.asked.delete(next);
      this._scan = Math.min(this._scan, 0.05);
    }

    /** Once a frame, after the sky and before it is drawn. `calm`: the city itself is still coming, which goes first. */
    update(dt, calm) {
      const { camera, renderer } = this, now = Rome.clock.t;
      this._scan -= dt;
      if (this._scan <= 0 && !calm) { this._scan = 0.4; this._choose(); }
      this.roofs.follow(camera.position);
      if (this.on) this.crowd.frame(camera, renderer, now, dt);
      this.particles.frame(camera, renderer, this.roofs);
      this.birds.frame(Rome.sky);
      this.rain.frame(Rome.sky);
      this.writing.update(camera.position);
      this.system.update(dt, this.me.world);
    }

    /** After the camera stands where it will be drawn from. */
    read(dt) { this.reader.update(dt); }
  };
})(window.Rome);
