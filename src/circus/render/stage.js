/**
 * The stage of the race mode: the chariots, the finish line, the lap counters' markers, the crowd and the cameras,
 * drawn into the main game's scene at the Circus Maximus. Everything is one `THREE.Group` handed to the game through
 * `factories.crowdField` (an entity with a Renderable), so the main game's RenderSyncSystem adds and removes it; nothing
 * here touches the scene directly. Coordinates: the race runs in the model's frame (x along the arena, y across, z up),
 * `Frame.toWorld` turns them into world metres, the way world/seating.js does.
 */
(function (Rome) {
  'use strict';
  const C = (Rome.circus = Rome.circus || {});
  const P = Rome.palette;

  /** The Circus landmark's place in the world: model frame (x, y, z up) to world (X east, Y up, Z south). */
  class Frame {
    constructor(rec, terrain) {
      this.X = rec.position[0]; this.Z = rec.position[1];
      this.Y = terrain.heightAt(this.X, this.Z);
      const h = ((rec.headingDeg || 0) * Math.PI) / 180;
      this.c = Math.cos(h); this.s = Math.sin(h);
    }
    toWorld(x, y, z, out) {
      out = out || {};
      out.x = this.X + x * this.c + y * this.s;
      out.z = this.Z + x * this.s - y * this.c;
      out.y = this.Y + (z || 0);
      return out;
    }
    toLocal(wx, wz) {
      const dx = wx - this.X, dz = wz - this.Z;
      return { x: dx * this.c + dz * this.s, y: dx * this.s - dz * this.c };
    }
    /** World direction (x, z) of a heading angle in the model frame. */
    dir(psi, out) {
      const cp = Math.cos(psi), sp = Math.sin(psi);
      out = out || {};
      out.x = cp * this.c + sp * this.s; out.z = cp * this.s - sp * this.c;
      return out;
    }
  }

  // ---- the chariot ---------------------------------------------------------------------------------------------
  const ANIM = { none: 0, leg: 1, wheel: 2 };
  const EYE = 0.95;   // eye height of a seated spectator above the tread

  class Geo {
    constructor() { this.pos = []; this.nrm = []; this.col = []; this.anim = []; this.tintv = []; this.curTint = 0; this.noBottom = false; this.shade = false; }
    _v(p, n, c, a) { this.pos.push(p[0], p[1], p[2]); this.nrm.push(n[0], n[1], n[2]); this.col.push(c.r, c.g, c.b); this.anim.push(a[0], a[1], a[2], a[3]); this.tintv.push(this.curTint); }
    /** A box centred (cx, cy, cz) of size (sx, sy, sz), tilted `rx` about its own x axis; a = [kind, pivotY, pivotZ, param]. */
    box(cx, cy, cz, sx, sy, sz, colour, rx, a) {
      const c = new THREE.Color(colour), an = a || [0, 0, 0, 0];
      const co = Math.cos(rx || 0), si = Math.sin(rx || 0);
      const rot = (v) => [v[0], v[1] * co - v[2] * si, v[1] * si + v[2] * co];
      const F = [
        [[1, 0, 0], [[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1]]], [[-1, 0, 0], [[-1, -1, 1], [-1, 1, 1], [-1, 1, -1], [-1, -1, -1]]],
        [[0, 1, 0], [[-1, 1, -1], [-1, 1, 1], [1, 1, 1], [1, 1, -1]]], [[0, -1, 0], [[-1, -1, 1], [-1, -1, -1], [1, -1, -1], [1, -1, 1]]],
        [[0, 0, 1], [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]], [[0, 0, -1], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]]],
      ];
      for (const [n, q] of F) {
        if (this.noBottom && n[1] === -1) continue;
        const nn = rot(n);
        // a baked light for the crowd (the game's own shading of big surfaces is too flat for small figures): top, front, sides, back
        const cc = this.shade ? c.clone().multiplyScalar(n[1] > 0 ? 1 : n[2] > 0 ? 0.86 : n[2] < 0 ? 0.66 : n[1] < 0 ? 0.55 : 0.76) : c;
        for (const k of [0, 1, 2, 0, 2, 3]) {
          const v = rot([q[k][0] * sx / 2, q[k][1] * sy / 2, q[k][2] * sz / 2]);
          this._v([cx + v[0], cy + v[1], cz + v[2]], nn, cc, an);
        }
      }
    }
    /** A prism with its axis along x (a wheel): radius r, thickness t, `n` sides, centre (cx, cy, cz). */
    disc(cx, cy, cz, r, t, colour, n, a) {
      const c = new THREE.Color(colour);
      const ring = (x) => { const o = []; for (let k = 0; k < n; k++) { const q = (k / n) * Math.PI * 2; o.push([x, cy + Math.cos(q) * r, cz + Math.sin(q) * r]); } return o; };
      const A = ring(cx - t / 2), B = ring(cx + t / 2);
      for (let k = 0; k < n; k++) {
        const j = (k + 1) % n, q = ((k + 0.5) / n) * Math.PI * 2, nr = [0, Math.cos(q), Math.sin(q)];
        this._v(A[k], nr, c, a); this._v(A[j], nr, c, a); this._v(B[j], nr, c, a);
        this._v(A[k], nr, c, a); this._v(B[j], nr, c, a); this._v(B[k], nr, c, a);
        this._v([cx - t / 2, cy, cz], [-1, 0, 0], c, a); this._v(A[j], [-1, 0, 0], c, a); this._v(A[k], [-1, 0, 0], c, a);
        this._v([cx + t / 2, cy, cz], [1, 0, 0], c, a); this._v(B[k], [1, 0, 0], c, a); this._v(B[j], [1, 0, 0], c, a);
      }
    }
    geometry() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.pos), 3));
      g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.nrm), 3));
      g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.col), 3));
      g.setAttribute('aAnim', new THREE.BufferAttribute(new Float32Array(this.anim), 4));
      g.setAttribute('aTint', new THREE.BufferAttribute(new Float32Array(this.tintv), 1));
      return g;
    }
  }

  /** The quadriga facing +z, origin on the ground under the axle: chariot behind, four horses abreast ahead, driver standing. */
  function buildChariot(car) {
    const g = new Geo(), fc = P[car.faction.colour];
    const wood = P.timber, dark = P.wood_weathered || P.timber, bronze = P.bronze, skin = P.skinMid;
    // wheels: a disc with three spokes proud of its face, so the turning shows
    for (const sx of [-0.82, 0.82]) {
      const a = [ANIM.wheel, 0.52, 0, 1];
      g.disc(sx, 0.52, 0, 0.52, 0.09, dark, 10, a);
      for (let k = 0; k < 3; k++) g.box(sx + Math.sign(sx) * 0.055, 0.52, 0, 0.03, 1.02, 0.09, bronze, (k * Math.PI) / 3, a);
    }
    g.box(0, 0.52, 0, 1.64, 0.07, 0.07, bronze);                       // axle
    g.box(0, 0.68, 0, 1.3, 0.1, 1.15, wood);                           // floor
    g.box(0, 1.02, 0.56, 1.3, 0.6, 0.08, fc);                          // front guard in the faction's colour
    for (const sx of [-0.62, 0.62]) g.box(sx, 1.0, 0.1, 0.07, 0.56, 1.0, wood);   // side guards
    g.box(0, 1.34, 0.56, 1.34, 0.06, 0.12, bronze);                    // rail
    g.box(0, 1.0, 1.8, 0.1, 0.1, 3.2, wood, -0.07);                    // pole
    g.box(0, 1.5, 3.3, 2.2, 0.09, 0.09, wood);                         // yoke
    // driver
    g.box(0, 1.15, -0.2, 0.32, 0.8, 0.22, fc);                         // legs (tunic)
    g.box(0, 1.8, -0.2, 0.42, 0.62, 0.26, fc);                         // torso
    g.box(0, 2.28, -0.2, 0.2, 0.22, 0.2, skin);                        // head
    g.box(0, 2.42, -0.2, 0.25, 0.1, 0.27, P.timber);                   // leather cap
    g.box(0, 1.9, 0.1, 0.5, 0.1, 0.34, skin);                          // arms forward
    g.box(-0.18, 1.62, 1.9, 0.03, 0.03, 3.1, P.cartIron || 0x333333, -0.045);    // reins
    g.box(0.18, 1.62, 1.9, 0.03, 0.03, 3.1, P.cartIron || 0x333333, -0.045);
    // horses
    const xs = [-1.38, -0.46, 0.46, 1.38], zc = 4.5;
    car.team.horses.forEach((h, i) => {
      const x = xs[i], col = P[h.coat], mane = P.horseBlack;
      g.box(x, 1.5, zc, 0.52, 0.7, 1.55, col);                         // body
      g.box(x, 1.95, zc + 0.95, 0.26, 0.7, 0.3, col, -0.55);           // neck
      g.box(x, 2.25, zc + 1.28, 0.2, 0.22, 0.52, col, 0.2);           // head
      g.box(x, 2.46, zc + 1.1, 0.12, 0.3, 0.12, fc, 0.1);              // plume in the faction's colour
      g.box(x, 1.45, zc - 0.88, 0.1, 0.7, 0.12, mane, 0.15);           // tail
      g.box(x, 1.82, zc, 0.6, 0.06, 0.12, bronze);                     // harness strap
      for (const [lx, lz, sg] of [[-0.17, 0.55, 1], [0.17, 0.55, -1], [-0.17, -0.55, -1], [0.17, -0.55, 1]])
        g.box(x + lx, 0.78, zc + lz, 0.12, 0.9, 0.14, col, 0, [ANIM.leg, 1.2, zc + lz, sg]);
    });
    return g.geometry();
  }

  /**
   * A seated person facing +z, origin on the seat tread (hips at z -0.05). aTint: 1 tunic (instance colour), 2 skin, 3 hair, 0 fixed.
   * The detailed one adds sleeves, arms (which rise when the crowd cheers), neck, belt and sandals.
   */
  function personGeometry(detailed) {
    const g = new Geo(); g.noBottom = true; g.shade = true;
    const skin = P.skinMid, hair = P.hairDark || 0x2b2118;
    g.curTint = 1;
    g.box(0, 0.1, 0.2, 0.34, 0.14, 0.46, 0xffffff);                  // thighs (tunic to the knee)
    g.box(0, 0.5, -0.05, 0.38, 0.6, 0.22, 0xffffff);                 // torso
    g.curTint = 2;
    for (const sx of [-0.1, 0.1]) g.box(sx, -0.17, 0.42, 0.12, 0.42, 0.12, skin);   // shins, hanging over the step below
    g.box(0, 0.93, 0.0, 0.19, 0.21, 0.2, skin);                      // head
    g.curTint = 3;
    g.box(0, 1.06, -0.02, 0.21, 0.07, 0.22, hair);
    if (detailed) {
      g.box(0, 0.95, -0.12, 0.21, 0.2, 0.04, hair);
      g.curTint = 1;
      for (const sx of [-0.235, 0.235]) g.box(sx, 0.7, -0.05, 0.11, 0.16, 0.15, 0xffffff);   // short sleeves
      g.curTint = 2;
      g.box(0, 0.82, -0.03, 0.1, 0.08, 0.1, skin);                   // neck
      for (const sx of [-0.235, 0.235]) g.box(sx, 0.5, -0.02, 0.08, 0.34, 0.085, skin, 0, [1, 0.72, -0.05, 0]);   // arms, hanging from the shoulder
      g.curTint = 0;
      g.box(0, 0.32, -0.05, 0.4, 0.06, 0.25, P.tunicBrown);          // belt
      for (const sx of [-0.1, 0.1]) g.box(sx, -0.4, 0.49, 0.13, 0.06, 0.22, P.timber);   // sandals
    }
    return g.geometry();
  }

  const VERT_COMMON = `#include <common>
    attribute vec4 aAnim;
    uniform float uStride;
    uniform float uWheel;
    float rigAngle() {
      if (aAnim.x > 1.5) return uWheel;
      if (aAnim.x > 0.5) return aAnim.w * sin(uStride) * 0.7;
      return 0.0;
    }`;
  const VERT_BEGIN = `vec3 transformed = vec3(position);
    if (aAnim.x > 0.5) {
      float ra = rigAngle(), rc = cos(ra), rs = sin(ra), dy = transformed.y - aAnim.y, dz = transformed.z - aAnim.z;
      transformed.y = aAnim.y + dy * rc - dz * rs;
      transformed.z = aAnim.z + dy * rs + dz * rc;
    }`;

  class CarView {
    constructor(car) {
      this.car = car;
      this.u = { uStride: { value: 0 }, uWheel: { value: 0 } };
      const m = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
      m.customProgramCacheKey = () => 'rome-circus-car';
      m.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, this.u);
        sh.vertexShader = sh.vertexShader.replace('#include <common>', VERT_COMMON).replace('#include <begin_vertex>', VERT_BEGIN);
      };
      this.mesh = new THREE.Mesh(buildChariot(car), m);
      this.mesh.frustumCulled = false;
      this.mesh.rotation.order = 'YXZ';
      this.mesh.raycast = () => {};
      this.mesh.userData.noFarShadow = true;
      this.stride = 0; this.wheel = 0;
    }
  }

  // ---- the stage -------------------------------------------------------------------------------------------------
  class Stage {
    constructor(game, rec, track) {
      this.game = game; this.rec = rec; this.track = track;
      this.frame = new Frame(rec, game.terrain);
      this.group = new THREE.Group();
      this.views = [];
      this.tmp = { x: 0, y: 0, z: 0 };
      this.mood = 0; this.moodTarget = 0;
      this._fov = game.render.camera.fov;
      this.counterCovers = [];
      this._camPos = null; this.camMode = 0;
      this.look = { yaw: 0, pitch: 0, idle: 0 };     // the driver's head, turned by the mouse in first person
      this.camNames = ['First person', 'Chase', 'Stands'];
      this._buildLine();
      this._buildCounters();
      this.entity = game.factories.crowdField({ group: this.group });
    }

    _box(cx, cy, cz, sx, sy, sz, colour) {
      const g = new Geo(); g.box(0, 0, 0, sx, sz, sy, colour);   // sx along the arena, sy across it, sz up (the mesh's local z is the model's -y)
      const mesh = new THREE.Mesh(g.geometry(), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
      this.frame.toWorld(cx, cy, cz, this.tmp);
      mesh.position.set(this.tmp.x, this.tmp.y, this.tmp.z);
      mesh.rotation.y = -Math.atan2(this.frame.s, this.frame.c);   // the mesh's +x is the model's +x
      mesh.userData.noFarShadow = true; mesh.raycast = () => {};
      this.group.add(mesh);
      return mesh;
    }

    /** The chalk line across the south straight, the finish: a thin white slab in the model's frame. */
    _buildLine() {
      const t = this.track;
      const y0 = -(t.halfW + 0.4), y1 = -(t.RA - 0.3);
      this.line = this._box(t.lineX, (y0 + y1) / 2, 0.07, 0.7, Math.abs(y1 - y0), 0.06, P.marble);
    }

    /** Dark covers over the eggs and dolphins that the laps have taken (the model's own counters stay as they are). */
    _buildCounters() {
      const sp = Rome.seating.trackOf(C.rules.modelId).spina;
      this.counters = { eggs: [], dolphins: [] };
      const zb = sp.top + 1.4, xe = sp.x0 + sp.ends, xd = sp.x1 - sp.ends;
      for (let i = 0; i < sp.eggs; i++) { const m = this._box(xe + (i - (sp.eggs - 1) / 2) * 1.6, 0, zb + 0.4, 0.8, 0.8, 0.95, P.shadow || 0x222222); m.visible = false; this.counters.eggs.push(m); }
      for (let i = 0; i < sp.dolphins; i++) { const m = this._box(xd + (i - (sp.dolphins - 1) / 2) * 1.6, 0, zb + 0.35, 1.7, 0.6, 0.7, P.shadow || 0x222222); m.visible = false; this.counters.dolphins.push(m); }
    }

    setLaps(n) {
      this.counters.eggs.forEach((m, i) => { m.visible = i < n; });
      this.counters.dolphins.forEach((m, i) => { m.visible = i < n; });
    }

    addCars(cars) {
      for (const car of cars) { const v = new CarView(car); this.views.push(v); this.group.add(v.mesh); }
    }

    clearCars() {
      for (const v of this.views) { this.group.remove(v.mesh); v.mesh.geometry.dispose(); v.mesh.material.dispose(); }
      this.views = [];
    }

    /**
     * Spectators on the seat rows of the Circus (Rome.seating.rows). A seated figure of boxes: tunic in the colour of the
     * block's faction (or plain wool), bare skin and shins, a belt, sandals, hair. Colour comes per instance, skin and hair
     * lightness vary per person, and the arms go up and the people bob when the race gets loud (all in the shader, so a frame
     * costs one uniform). People within 30 m of a spectator's seat get the detailed figure; the rest a plainer one.
     */
    buildCrowd(playerFactionId, seed, seat) {
      if (this.crowd) { for (const m of this.crowd.meshes) { this.group.remove(m); m.geometry.dispose(); } this.crowd = null; }
      const rows = Rome.seating.rows(this.rec, this.game.terrain);
      const rng = new C.Rng(seed || 7);
      const cap = 9000, tierW = { lower: 1.5, middle: 1.0, upper: 0.45 };
      const me = seat ? this.seatPoint(seat) : null;
      const rowMid = (r) => [(r.a[0] + r.b[0]) / 2, (r.a[2] + r.b[2]) / 2];
      const near = (r) => { if (!me) return 1; const m = rowMid(r); return Math.hypot(m[0] - me.x, m[1] - me.z) < 45 ? 3.2 : 1; };
      let total = 0; for (const r of rows) total += r.seats * (tierW[r.tier] || 0.8) * near(r);
      const p = Math.min(1, cap / Math.max(1, total));
      const base = [], detail = [];
      for (const r of rows) {
        const w = Math.min(0.92, (tierW[r.tier] || 0.8) * p * near(r));
        for (let i = 0; i < r.seats && base.length + detail.length < cap; i++) {
          if (rng.next() > w) continue;
          const k = (i + 0.5) / r.seats;
          const x = r.a[0] + (r.b[0] - r.a[0]) * k, y = r.a[1] + (r.b[1] - r.a[1]) * k, z = r.a[2] + (r.b[2] - r.a[2]) * k;
          let d = 1e9;
          if (me) {
            d = Math.hypot(x - me.x, z - me.z);
            if (d < 1.5 && Math.abs(y - (me.y - EYE)) < 1.5) continue;     // nobody on top of the spectator
          }
          const spot = [x, y + 0.05, z, Math.atan2(r.face[0], r.face[1])];
          (d < 30 ? detail : base).push(spot);
        }
      }
      if (!base.length && !detail.length) return 0;
      if (!this.crowdU) this.crowdU = { uMood: { value: 0 }, uTime: { value: 0 } };
      const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
      mat.customProgramCacheKey = () => 'rome-circus-crowd';
      mat.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, this.crowdU);
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', `#include <common>
            attribute float aTint; attribute vec4 aAnim; attribute vec3 aVar;
            uniform float uMood; uniform float uTime;`)
          .replace('#include <color_vertex>', `#include <color_vertex>
            vec3 cc = color.rgb;
            if (aTint > 0.5 && aTint < 1.5) cc *= instanceColor.rgb;
            else if (aTint > 1.5 && aTint < 2.5) cc *= aVar.x;
            else if (aTint > 2.5) cc *= aVar.y;
            vColor.rgb = cc;`)
          // the city's haze reads the world position from modelMatrix alone (render/atmosphere.js), which leaves out the instance's own place: without this every person is fogged as if standing at the world origin
          .replace('#include <fog_vertex>', '#ifdef USE_FOG\n vFogWorld = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;\n#endif')
          .replace('#include <begin_vertex>', `vec3 transformed = vec3(position);
            float cheer = uMood * (0.5 + 0.5 * sin(uTime * 5.0 + aVar.z));
            if (aAnim.x > 0.5) {
              float ra = -2.7 * cheer * step(0.35, uMood), rc = cos(ra), rs = sin(ra), dy = transformed.y - aAnim.y, dz = transformed.z - aAnim.z;
              transformed.y = aAnim.y + dy * rc - dz * rs; transformed.z = aAnim.z + dy * rs + dz * rc;
            }
            transformed.y += max(0.0, sin(uTime * 7.0 + aVar.z)) * 0.28 * uMood;`);
      };
      const facW = ['factionBlue', 'factionGreen', 'factionBlue', 'factionGreen', 'factionRed', 'factionWhite'];
      const wool = ['tunicUndyed', 'tunicUndyed', 'tunicWhite', 'tunicBrown', 'tunicOchre', 'tunicMadder', 'tunicBlue', 'tunicGreen', 'tunicGrey', 'tunicPurple'];
      const own = C.factions.findIndex((f) => f.id === playerFactionId);
      const col = new THREE.Color();
      const make = (geo, spots) => {
        const n = spots.length; if (!n) return null;
        const mesh = new THREE.InstancedMesh(geo, mat, n), a = mesh.instanceMatrix.array, v = new Float32Array(n * 3);
        mesh.frustumCulled = false; mesh.castShadow = false; mesh.raycast = () => {};
        mesh.userData.castShadow = false; mesh.userData.noFarShadow = true;
        for (let i = 0; i < n; i++) {
          const sp = spots[i], loc = this.frame.toLocal(sp[0], sp[2]);
          const block = Math.floor(((Math.atan2(loc.y, loc.x - 40) + Math.PI) / (Math.PI * 2)) * 16);
          const u = rng.next();
          let key;
          if (u < 0.5) key = facW[(block * 5 + 1) % 6]; else if (u < 0.58 && own >= 0) key = ['factionRed', 'factionWhite', 'factionGreen', 'factionBlue'][own]; else key = wool[Math.floor(rng.next() * wool.length)];
          col.set(P[key]).multiplyScalar(0.82 + rng.next() * 0.3); mesh.setColorAt(i, col);
          v[i * 3] = 0.72 + rng.next() * 0.5; v[i * 3 + 1] = 0.45 + rng.next() * 0.95; v[i * 3 + 2] = rng.next() * 6.28;
          const c = Math.cos(sp[3]), sn = Math.sin(sp[3]), o = i * 16;
          a[o] = c; a[o + 1] = 0; a[o + 2] = -sn; a[o + 3] = 0; a[o + 4] = 0; a[o + 5] = 1; a[o + 6] = 0; a[o + 7] = 0;
          a[o + 8] = sn; a[o + 9] = 0; a[o + 10] = c; a[o + 11] = 0; a[o + 12] = sp[0]; a[o + 13] = sp[1]; a[o + 14] = sp[2]; a[o + 15] = 1;
        }
        geo.setAttribute('aVar', new THREE.InstancedBufferAttribute(v, 3));
        mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true;
        this.group.add(mesh);
        return mesh;
      };
      const meshes = [make(personGeometry(false), base), make(personGeometry(true), detail)].filter(Boolean);
      this.crowd = { meshes, n: base.length + detail.length, detail: detail.length };
      return this.crowd.n;
    }

    // ---- the imperial box and the spectator's seat ----------------------------------------------------------------
    /** Figures of the imperial box (the pulvinar, y +RA+1 to +RA+11, floor at 12.8 m in the model): in 210 Septimius Severus was away in Britain (memory), so his sons and the empress sit there. */
    buildImperialBox() {
      const g = new Geo(), tr = this.track, y = tr.RA + 5.0, z = 12.9;
      const seated = (x, yy, body, trim, skin) => {
        g.box(x, z + 0.55, -yy, 0.5, 0.18, 0.5, P.marble);                 // chair
        g.box(x, z + 1.0, -yy, 0.46, 0.7, 0.28, body);                      // body
        g.box(x, z + 1.0, -yy + 0.02, 0.5, 0.2, 0.3, trim);                 // band or cloak
        g.box(x, z + 1.52, -yy, 0.22, 0.24, 0.22, skin || P.skinLight);     // head
        g.box(x, z + 0.55, -yy + 0.3, 0.4, 0.22, 0.34, body);               // lap
      };
      const standing = (x, yy, body, trim) => {
        g.box(x, z + 0.55, -yy, 0.34, 1.1, 0.24, body);
        g.box(x, z + 1.45, -yy, 0.4, 0.5, 0.26, trim);
        g.box(x, z + 1.95, -yy, 0.22, 0.24, 0.22, P.skinMid);
      };
      seated(-26, y, P.woolWhite, P.factionBlue);                           // Caracalla, a Blue
      seated(-22, y, P.woolWhite, P.factionGreen);                          // Geta, a Green
      seated(-18, y, P.woolOchre, P.woolWhite);                             // Julia Domna
      for (const x of [-31, -14]) seated(x, y + 0.6, P.woolUndyed, P.woolBrown);
      for (const x of [-32.5, -11.5]) standing(x, tr.RA + 3.3, P.legionRed, P.legionRed);   // guards
      for (const x of [-29, -24, -20, -16]) standing(x, y + 2.8, P.woolWhite, P.woolUndyed);
      const mesh = new THREE.Mesh(g.geometry(), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
      this.frame.toWorld(0, 0, 0, this.tmp);
      mesh.position.set(this.tmp.x, this.tmp.y, this.tmp.z);
      mesh.rotation.y = -Math.atan2(this.frame.s, this.frame.c);
      mesh.userData.noFarShadow = true; mesh.raycast = () => {};
      this.group.add(mesh);
      this.boxMesh = mesh;
    }

    /** A seat on the far side from the box (the Aventine side, y < 0), middle tier, nearest the model's x `x`. */
    findSeat(x) {
      const rows = Rome.seating.rows(this.rec, this.game.terrain), f = this.frame;
      let best = null, bs = Infinity;
      for (const r of rows) {
        if (r.tier !== 'middle' && r.tier !== 'lower') continue;
        const m = f.toLocal((r.a[0] + r.b[0]) / 2, (r.a[2] + r.b[2]) / 2);
        const fy = r.face[0] * f.s - r.face[1] * f.c;
        if (m.y > -45 || fy < 0.9) continue;
        const sc = Math.abs(m.x - x) + (r.tier === 'middle' ? 0 : 12);
        if (sc < bs) { bs = sc; best = r; }
      }
      if (!best) return null;
      const la = f.toLocal(best.a[0], best.a[2]), lb = f.toLocal(best.b[0], best.b[2]);
      return { row: best, t: 0.5, flip: lb.x < la.x, len: Math.hypot(best.b[0] - best.a[0], best.b[2] - best.a[2]) };
    }

    seatPoint(seat) {
      const r = seat.row, t = seat.t;
      return { x: r.a[0] + (r.b[0] - r.a[0]) * t, y: r.a[1] + (r.b[1] - r.a[1]) * t + EYE, z: r.a[2] + (r.b[2] - r.a[2]) * t };
    }

    /**
     * The spectator's view. `v` = { seat, yaw, pitch, follow, zoom }: yaw is the world angle from +z towards +x
     * (so a turn to the right lowers it), `follow` aims at `target` (a car's world point) by itself.
     */
    spectate(dt, v, target) {
      const cam = this.game.render.camera, p = this.seatPoint(v.seat);
      if (v.follow && target) {
        const dx = target.x - p.x, dz = target.z - p.z, dy = target.y - p.y, h = Math.hypot(dx, dz);
        const wy = Math.atan2(dx, dz), wp = Math.atan2(dy, h);
        let dyaw = wy - v.yaw; dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
        const k = 1 - Math.exp(-dt * 3.5);
        v.yaw += dyaw * k; v.pitch += (wp - v.pitch) * k;
      }
      v.pitch = Math.max(-1.2, Math.min(1.2, v.pitch));
      const cp = Math.cos(v.pitch);
      cam.position.set(p.x, p.y, p.z);
      cam.lookAt(p.x + Math.sin(v.yaw) * cp * 10, p.y + Math.sin(v.pitch) * 10, p.z + Math.cos(v.yaw) * cp * 10);
      const fov = v.zoom ? 22 : (v.follow ? 46 : 62);
      if (Math.abs(cam.fov - fov) > 0.05) { cam.fov += (fov - cam.fov) * Math.min(1, dt * 6); cam.updateProjectionMatrix(); }
    }

    /** Puts every car mesh where the simulation has it. */
    sync(dt, time) {
      const f = this.frame, d = {};
      for (const v of this.views) {
        const car = v.car;
        f.toWorld(car.x, car.y, 0, this.tmp);
        f.dir(car.psi, d);
        const m = v.mesh;
        m.position.set(this.tmp.x, this.tmp.y, this.tmp.z);
        m.rotation.set(0, Math.atan2(d.x, d.z), car.roll, 'YXZ');
        m.visible = car.status !== 'cleared';
        const run = car.status === 'racing' ? car.v : 0;
        v.stride += dt * run * 0.62 * 2;                    // a stride about every 10 m at a gallop
        v.wheel += dt * run / 0.52;
        v.u.uStride.value = v.stride; v.u.uWheel.value = v.wheel;
      }
      this.mood += (this.moodTarget - this.mood) * Math.min(1, dt * 1.5);
      this.moodTarget = Math.max(0.25, this.moodTarget - dt * 0.12);
      if (this.crowdU) { this.crowdU.uMood.value = this.mood > 0.04 ? this.mood : 0; this.crowdU.uTime.value = time; }
    }

    /** Camera: 0 first person (the charioteer's eyes), 1 chase, 2 stands. Reads the car and the frame; writes the game's camera. */
    camera(car, dt, snap) {
      const cam = this.game.render.camera, f = this.frame, tr = this.track;
      const d = {}; f.dir(car.psi, d);
      const w = f.toWorld(car.x, car.y, 0, {});
      let px, py, pz, lx, ly, lz, fov = 68;
      if (this.camMode === 1) {
        const back = 9 + car.v * 0.12;
        px = w.x - d.x * back; pz = w.z - d.z * back; py = w.y + 4.4;
        lx = w.x + d.x * 9; lz = w.z + d.z * 9; ly = w.y + 1.6; fov = 66 + car.v * 0.5;
      } else if (this.camMode === 0) {
        // first person: the charioteer's eyes (head at 2.3 m, a little behind the axle), the reins and four horses ahead
        px = w.x - d.x * 0.15; pz = w.z - d.z * 0.15; py = w.y + 2.32;
        const a = Math.atan2(d.x, d.z) + this.look.yaw, cp = Math.cos(this.look.pitch);
        lx = px + Math.sin(a) * cp * 40; lz = pz + Math.cos(a) * cp * 40; ly = py - 0.4 + Math.sin(this.look.pitch) * 40; fov = 76 + car.v * 0.5;
      } else {
        const bx = Math.max(tr.XS + 40, Math.min(tr.XC - 20, car.x));
        const p = f.toWorld(bx, tr.RA + 3.2, 9.0, {});
        px = p.x; py = p.y; pz = p.z;
        lx = w.x + d.x * 3; lz = w.z + d.z * 3; ly = w.y + 1.4; fov = 42;
      }
      if (this.camMode === 1 && !snap && this._camPos) {
        const k = 1 - Math.exp(-dt * 7);
        px = this._camPos.x + (px - this._camPos.x) * k; py = this._camPos.y + (py - this._camPos.y) * k; pz = this._camPos.z + (pz - this._camPos.z) * k;
      }
      // keep the camera inside the arena edge (the stands and walls are solid)
      const loc = f.toLocal(px, pz), out = { nx: 0, ny: 0 };
      if (this.camMode === 1) {
        const sd = tr.edge(loc.x, loc.y, out);
        if (sd > -2.5) { const back = sd + 2.5; const q = f.toWorld(loc.x - out.nx * back, loc.y - out.ny * back, 0, {}); px = q.x; pz = q.z; }
      }
      this._camPos = { x: px, y: py, z: pz };
      cam.position.set(px, py, pz);
      cam.lookAt(lx, ly, lz);
      if (this.camMode === 0 && car.roll) cam.rotateZ(-car.roll * 0.7);     // the car tilts under him when a wheel lifts or he goes over
      if (Math.abs(cam.fov - fov) > 0.05) { cam.fov += (fov - cam.fov) * Math.min(1, dt * 4); cam.updateProjectionMatrix(); }
    }

    /** Mouse movement (already scaled to radians) turns the driver's head; it drifts back to the road when the mouse rests. */
    turnHead(dyaw, dpitch, dt) {
      const l = this.look;
      if (dyaw || dpitch) { l.yaw = Math.max(-2.3, Math.min(2.3, l.yaw + dyaw)); l.pitch = Math.max(-1.0, Math.min(1.0, l.pitch + dpitch)); l.idle = 0; }
      else { l.idle += dt; if (l.idle > 1.4) { const k = Math.exp(-dt * 2.2); l.yaw *= k; l.pitch *= k; } }
    }

    cycleCamera() { this.camMode = (this.camMode + 1) % 3; this._camPos = null; return this.camNames[this.camMode]; }

    restoreCamera() {
      const cam = this.game.render.camera;
      if (this._fov !== null) { cam.fov = this._fov; cam.updateProjectionMatrix(); }
    }

    dispose() {
      this.clearCars();
      this.game.world.destroy(this.entity);   // RenderSync removes the group and frees its geometry
    }
  }

  C.Frame = Frame;
  C.Stage = Stage;
  C.buildChariot = buildChariot;
})(window.Rome);
