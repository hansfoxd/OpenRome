/**
 * The stage of the arena mode: the hatches, scenery, fighters, animals, the instanced crowd, the velarium, the imperial
 * box and the cameras, drawn into the main game's scene at the Colosseum. Everything is one THREE.Group handed to the game
 * through `factories.crowdField` (one Renderable); nothing here touches the scene directly. The sim runs in the model's
 * frame (x along the arena, y across, z up); Frame turns that into world metres, as world/seating.js does.
 */
(function (Rome) {
  'use strict';
  const C = (Rome.arena = Rome.arena || {});
  const P = Rome.palette, R = C.rules;
  const ease = (p) => p * p * (3 - 2 * p), lerp = (a, b, t) => a + (b - a) * t;

  const SAND = 0.2;      // the model's arena floor over its origin (M14_colosseum_build.py); z = 0 of the sim is the sand

  class Frame {
    constructor(rec, terrain) {
      this.X = rec.position[0]; this.Z = rec.position[1]; this.Y = terrain.heightAt(this.X, this.Z) + SAND;
      const h = ((rec.headingDeg || 0) * Math.PI) / 180; this.c = Math.cos(h); this.s = Math.sin(h); this.h = h;
    }
    toWorld(x, y, z, out) { out = out || {}; out.x = this.X + x * this.c + y * this.s; out.z = this.Z + x * this.s - y * this.c; out.y = this.Y + (z || 0); return out; }
    toLocal(wx, wz) { const dx = wx - this.X, dz = wz - this.Z; return { x: dx * this.c + dz * this.s, y: dx * this.s - dz * this.c }; }
    /** World direction (x, z) of a heading angle in the model frame. */
    dir(psi, out) { const cp = Math.cos(psi), sp = Math.sin(psi); out = out || {}; out.x = cp * this.c + sp * this.s; out.z = cp * this.s - sp * this.c; return out; }
    /** The Y rotation of a mesh facing +z so that it looks along model heading psi. */
    yaw(psi) { const d = this.dir(psi, {}); return Math.atan2(d.x, d.z); }
  }

  const EYE = 0.95;      // eye height of a seated spectator above the tread
  function personGeometry(detailed) {
    const g = new C.Geo(); g.noBottom = true; g.shade = true;
    const skin = P.skinMid, hair = P.hairDark || 0x2b2118;
    g.box(0, 0.1, 0.2, 0.34, 0.14, 0.46, 0xffffff);
    g.box(0, 0.5, -0.05, 0.38, 0.6, 0.22, 0xffffff);
    for (const sx of [-0.1, 0.1]) g.box(sx, -0.17, 0.42, 0.12, 0.42, 0.12, skin);
    g.box(0, 0.93, 0.0, 0.19, 0.21, 0.2, skin); g.box(0, 1.06, -0.02, 0.21, 0.07, 0.22, hair);
    if (detailed) {
      g.box(0, 0.95, -0.12, 0.21, 0.2, 0.04, hair);
      for (const sx of [-0.235, 0.235]) g.box(sx, 0.7, -0.05, 0.11, 0.16, 0.15, 0xffffff);
      g.box(0, 0.82, -0.03, 0.1, 0.08, 0.1, skin);
      for (const sx of [-0.235, 0.235]) g.box(sx, 0.5, -0.02, 0.08, 0.34, 0.085, skin, 0, [1, 0.72, -0.05, 0]);
      g.box(0, 0.32, -0.05, 0.4, 0.06, 0.25, P.woolBrown);
    }
    return g.geometry();
  }

  class Stage {
    constructor(game, rec, spec, arena) {
      this.game = game; this.rec = rec; this.spec = spec; this.arena = arena;
      this.frame = new Frame(rec, game.terrain);
      this.group = new THREE.Group(); this.group.userData.noFarShadow = true; // the awning must not count as a roof in render/openness.js
      this.tmp = { x: 0, y: 0, z: 0 };
      this.clip = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(this.frame.Y + 0.03));
      this.renderer = game.render.renderer;
      this._lc = this.renderer ? this.renderer.localClippingEnabled : false;
      if (this.renderer) this.renderer.localClippingEnabled = true;
      this._fov = game.render.camera.fov;
      this.views = new Map(); this.bviews = new Map(); this.sceneryMeshes = []; this.projMeshes = []; this.maskMeshes = [];
      this.mood = new Float32Array(C.CROWD_SECTIONS); this.crowdU = { uSec: { value: this.mood }, uTime: { value: 0 }, uGlobal: { value: 0.15 } };
      this.shake = 0; this.vm = null;
      this._buildMasks(); this._velarium(); this._imperialBox();
      this.entity = game.factories.crowdField({ group: this.group });
    }

    _place(mesh, x, y, z, psi) {
      this.frame.toWorld(x, y, z, this.tmp); mesh.position.set(this.tmp.x, this.tmp.y, this.tmp.z);
      mesh.rotation.y = this.frame.yaw(psi || 0);
    }
    _mesh(geo, mat, cast) { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.raycast = () => {}; m.userData.noFarShadow = !cast; m.castShadow = !!cast; return m; }
    _lambert(clip) { const m = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }); if (clip) m.clippingPlanes = [this.clip]; return m; }

    _buildMasks() {
      const g = new C.Geo(); g.box(0, 0, 0, 1, 0.06, 1, 0x050403);
      this.maskGeo = g.geometry();
      for (let i = 0; i < 12; i++) { const m = this._mesh(this.maskGeo, this._lambert(false), false); m.visible = false; this.group.add(m); this.maskMeshes.push(m); }
    }

    /** The awning, the same as over the Colosseum of the city (world/velarium.js), which steps aside while the games run. */
    _velarium() {
      this.velarium = this._mesh(Rome.velarium.geometry(this.rec, this.game.terrain, 'near'), new THREE.MeshLambertMaterial({ vertexColors: true }), true);
      this.group.add(this.velarium);
      this.game.render.canopyShadow(this.velarium, true);
    }
    setVelarium(on) { this.velarium.visible = !!on; this.game.render.canopyShadow(this.velarium, !!on); }

    /** Caracalla and Geta with Julia Domna and the guards, in the box on the short axis (bay 20). Severus is in Britain. */
    _imperialBox() {
      const g = new C.Geo(), y = this.spec.outer[1] - 48.2, z = 3.7 - SAND; // the box floor is measured from the model
      const seated = (x, body, trim, skin) => {
        g.box(x, z + 0.4, -y, 0.5, 0.18, 0.5, P.marble); g.box(x, z + 0.95, -y, 0.46, 0.7, 0.28, body); g.box(x, z + 0.95, -y + 0.02, 0.5, 0.2, 0.3, trim);
        g.box(x, z + 1.45, -y, 0.22, 0.24, 0.22, skin || P.skinLight); g.box(x, z + 0.55, -y + 0.3, 0.4, 0.22, 0.34, body);
      };
      const standing = (x, yy, body, trim) => { g.box(x, z + 0.55, -yy, 0.34, 1.1, 0.24, body); g.box(x, z + 1.45, -yy, 0.4, 0.5, 0.26, trim); g.box(x, z + 1.95, -yy, 0.22, 0.24, 0.22, P.skinMid); };
      seated(-2.5, P.woolWhite, P.factionBlue); seated(0.5, P.woolWhite, P.factionGreen); seated(3.5, P.woolOchre, P.woolWhite);
      for (const x of [-6, 6]) seated(x, P.woolUndyed, P.woolBrown);
      for (const x of [-8, 8]) standing(x, y + 1.4, P.legionRed, P.legionRed);
      for (const x of [-4, -1, 2, 5]) standing(x, y + 2.4, P.woolWhite, P.woolUndyed);
      const mesh = this._mesh(g.geometry(), this._lambert(false), false);
      this.frame.toWorld(0, 0, 0, this.tmp); mesh.position.set(this.tmp.x, this.tmp.y, this.tmp.z); mesh.rotation.y = -Math.atan2(this.frame.s, this.frame.c);
      this.group.add(mesh);
    }

    // ---- the crowd -----------------------------------------------------------------------------------------------
    /**
     * Spectators on the seat rows of the Colosseum (Rome.seating.rows): togas on the podium, first and middle tiers, tunics
     * above, the poor and women in the wooden gallery. About 9,000 are drawn, thickest near `seat`; colour per instance, mood
     * per section of the stands. The seat of the player is left empty.
     */
    buildCrowd(seed, seat) {
      if (this.crowd) { for (const m of this.crowd.meshes) { this.group.remove(m); m.geometry.dispose(); } this.crowd = null; }
      const rows = Rome.seating.rows(this.rec, this.game.terrain), rng = new C.Rng(seed || 7), cap = 9000, f = this.frame;
      const tierW = { podium: 0.9, primum: 0.8, imum: 0.85, secundum: 0.7, summum: 0.6 };
      const me = seat ? this.seatPoint(seat) : null;
      const near = (r) => { if (!me) return 1; const mx = (r.a[0] + r.b[0]) / 2, mz = (r.a[2] + r.b[2]) / 2; return Math.hypot(mx - me.x, mz - me.z) < 55 ? 2.6 : 1; };
      let total = 0; for (const r of rows) total += r.seats * (tierW[r.tier] || 0.7) * near(r);
      const p = Math.min(1, cap / Math.max(1, total)), base = [], detail = [];
      for (const r of rows) {
        const w = Math.min(0.94, (tierW[r.tier] || 0.7) * p * near(r));
        for (let i = 0; i < r.seats && base.length + detail.length < cap; i++) {
          if (rng.next() > w) continue;
          const k = (i + 0.5) / r.seats;
          const x = r.a[0] + (r.b[0] - r.a[0]) * k, y = r.a[1] + (r.b[1] - r.a[1]) * k, z = r.a[2] + (r.b[2] - r.a[2]) * k;
          let d = 1e9;
          if (me) { d = Math.hypot(x - me.x, z - me.z); if (d < 1.4 && Math.abs(y - (me.y - EYE)) < 1.5) continue; }
          (d < 30 ? detail : base).push([x, y + 0.05, z, Math.atan2(r.face[0], r.face[1]), r.tier]);
        }
      }
      if (!base.length && !detail.length) return 0;
      const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
      mat.customProgramCacheKey = () => 'rome-arena-crowd';
      mat.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, this.crowdU);
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', `#include <common>
            attribute vec4 aAnim; attribute vec4 aVar; uniform float uSec[8]; uniform float uTime; uniform float uGlobal;`)
          .replace('#include <color_vertex>', `#include <color_vertex>
            vec3 cc = color.rgb;
            if (color.r > 0.99 && color.g > 0.99 && color.b > 0.99) cc = instanceColor.rgb;
            vColor.rgb = cc;`)
          .replace('#include <fog_vertex>', '#ifdef USE_FOG\n vFogWorld = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;\n#endif')
          .replace('#include <begin_vertex>', `vec3 transformed = vec3(position);
            float mood = uSec[int(aVar.w)];
            float cheer = mood * (0.5 + 0.5 * sin(uTime * 5.0 + aVar.z));
            if (aAnim.x > 0.5) {
              float ra = -2.7 * cheer * step(0.35, mood), rc = cos(ra), rs = sin(ra), dy = transformed.y - aAnim.y, dz = transformed.z - aAnim.z;
              transformed.y = aAnim.y + dy * rc - dz * rs; transformed.z = aAnim.z + dy * rs + dz * rc;
            }
            transformed.y += max(0.0, sin(uTime * 7.0 + aVar.z)) * 0.26 * mood * step(0.4, mood);`);
      };
      const tunic = ['tunicUndyed', 'tunicUndyed', 'tunicWhite', 'tunicBrown', 'tunicOchre', 'tunicMadder', 'tunicBlue', 'tunicGreen', 'tunicGrey', 'tunicPurple'], pale = ['tunicWhite', 'tunicUndyed', 'tunicOchre', 'tunicMadder'];
      const col = new THREE.Color();
      const make = (geo, spots) => {
        const n = spots.length; if (!n) return null;
        const mesh = new THREE.InstancedMesh(geo, mat, n), a = mesh.instanceMatrix.array, v = new Float32Array(n * 4);
        mesh.frustumCulled = false; mesh.castShadow = false; mesh.raycast = () => {}; mesh.userData.noFarShadow = true;
        const mood = new C.CrowdMood();
        for (let i = 0; i < n; i++) {
          const sp = spots[i], loc = f.toLocal(sp[0], sp[2]), u = rng.next();
          let key;
          if (sp[4] === 'podium' || sp[4] === 'primum') key = u < 0.85 ? 'tunicWhite' : 'tunicUndyed';
          else if (sp[4] === 'summum') key = pale[Math.floor(rng.next() * pale.length)]; else key = u < 0.3 ? 'tunicWhite' : tunic[Math.floor(rng.next() * tunic.length)];
          col.set(P[key]).multiplyScalar(0.82 + rng.next() * 0.3); mesh.setColorAt(i, col);
          v[i * 4] = 0.72 + rng.next() * 0.5; v[i * 4 + 1] = rng.next(); v[i * 4 + 2] = rng.next() * 6.28; v[i * 4 + 3] = mood.sectionOf(loc.x, loc.y);
          const c = Math.cos(sp[3]), sn = Math.sin(sp[3]), o = i * 16;
          a[o] = c; a[o + 1] = 0; a[o + 2] = -sn; a[o + 3] = 0; a[o + 4] = 0; a[o + 5] = 1; a[o + 6] = 0; a[o + 7] = 0; a[o + 8] = sn; a[o + 9] = 0; a[o + 10] = c; a[o + 11] = 0; a[o + 12] = sp[0]; a[o + 13] = sp[1]; a[o + 14] = sp[2]; a[o + 15] = 1;
        }
        geo.setAttribute('aVar', new THREE.InstancedBufferAttribute(v, 4));
        mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; this.group.add(mesh);
        return mesh;
      };
      const meshes = [make(personGeometry(false), base), make(personGeometry(true), detail)].filter(Boolean);
      this.crowd = { meshes, n: base.length + detail.length };
      return this.crowd.n;
    }

    /** The rows of the player's rank: a seat { row, t, flip, len } nearest a wanted place on the south side. */
    findSeat(tierName, wantX, wantY) {
      const rows = Rome.seating.rows(this.rec, this.game.terrain), f = this.frame;
      let best = null, bs = 1e9;
      const byTier = rows.filter((r) => r.tier === tierName);
      const mid = byTier.length ? byTier[Math.floor(byTier.length / 2)].row : 0;
      for (const r of byTier) {
        const m = f.toLocal((r.a[0] + r.b[0]) / 2, (r.a[2] + r.b[2]) / 2), sc = Math.hypot(m.x - wantX, m.y - wantY) + Math.abs(r.row - mid) * 2.5;
        if (sc < bs) { bs = sc; best = r; }
      }
      if (!best) return null;
      const la = f.toLocal(best.a[0], best.a[2]), lb = f.toLocal(best.b[0], best.b[2]);
      return { row: best, t: 0.5, flip: lb.x < la.x, len: Math.hypot(best.b[0] - best.a[0], best.b[2] - best.a[2]) };
    }
    seatPoint(seat) { const r = seat.row, t = seat.t; return { x: r.a[0] + (r.b[0] - r.a[0]) * t, y: r.a[1] + (r.b[1] - r.a[1]) * t + EYE, z: r.a[2] + (r.b[2] - r.a[2]) * t }; }

    // ---- scenery -------------------------------------------------------------------------------------------------
    setScenery(list) {
      for (const m of this.sceneryMeshes) { this.group.remove(m.mesh); m.mesh.geometry.dispose(); }
      this.sceneryMeshes = [];
      list.forEach((o, i) => {
        const geo = o.kind === 'tree' ? C.fig.buildTree() : o.kind === 'monster' ? C.fig.buildMonster() : C.fig.buildRock(i * 17 + 3);
        const mesh = this._mesh(geo, this._lambert(true), true); this.group.add(mesh);
        this.sceneryMeshes.push({ mesh, o });
      });
    }
    _syncScenery() {
      for (const s of this.sceneryMeshes) { const o = s.o; this._place(s.mesh, o.x, o.y, (o.rise - 1) * 3.2, 0); }
    }

    // ---- fighters, animals, projectiles ---------------------------------------------------------------------------
    _view(f) {
      let v = this.views.get(f);
      if (v) return v;
      const u = C.fig.newUniforms();
      const geo = f.referee ? C.fig.buildReferee() : C.fig.buildFighter(f.typeKey, { tunic: f.tunic || (f.team === 1 ? 'tunicRed' : f.team === 2 ? 'woolBlue' : 'woolBrown'), crest: f.type.crest, weapon: null });
      const mesh = this._mesh(geo, C.fig.figureMaterial(u, this.clip), true); mesh.rotation.order = 'YXZ'; this.group.add(mesh);
      v = { mesh, u, stride: 0, flash: 0, wasHit: -9 };
      this.views.set(f, v); return v;
    }
    /** Poses the arm uniforms of a fighter from its state. fp = first-person adjustments. */
    pose(f, v, dt, fp) {
      let r = fp ? -1.1 : -0.8, l = fp ? -0.35 : -0.2, guard = 0;
      const a = f.act, st = f.state, low = f.line === 'low', rest = fp ? -1.1 : -0.8;
      // where the arm goes back to and where the blow ends: a high blow rises overhead, a low one swings back behind the hip
      const thrust = a && (a.kind === 'thrust' || a.kind === 'heavyThrust');
      const back = thrust ? (fp ? (low ? 0.1 : -0.3) : f.line ? (low ? 0.6 : -2.3) : 0.1) : low ? 1.1 : a && a.heavy ? 2.5 : 2.1, end = thrust ? (low && !fp ? -1.0 : -1.55) : low ? -0.95 : -1.4;
      if (st === 'windup' && a) {
        const p = ease(Math.min(1, f.t / a.wind));
        if (a.kind === 'bash') { r = -0.6; l = lerp(-0.3, 0.6, p); } else if (a.kind === 'net') { r = rest; l = lerp(-0.2, 2.2, p); } else r = lerp(rest, back, p);
      } else if (st === 'active' && a) {
        const p = Math.min(1, f.t / a.act);
        if (a.kind === 'bash') { r = -0.6; l = lerp(0.6, -1.5, p); } else if (a.kind === 'net') { r = rest; l = lerp(2.2, -1.5, ease(p)); } else r = lerp(back, end, ease(p));
      } else if (st === 'recover' && a && a.kind === 'pick') { r = rest; l = 0.4; }
      else if (st === 'recover' && a && a.kind !== 'swap' && a.kind !== 'net' && a.kind !== 'bash') {
        r = lerp(end, rest, ease(Math.min(1, f.t / (a.rec || 0.3))));
      } else if (st === 'guard') { guard = Math.min(1, f.guardT / 0.12); r = lerp(r, low ? -0.45 : fp ? -0.9 : -1.2, guard); l = lerp(l, low ? -0.6 : -1.0, guard); }
      else if (st === 'stagger') { r = 0.3; l = 0.2; }
      else if (st === 'dodge') { r = -0.6; }
      else if (st === 'down') { r = 0.8; l = 0.8; }
      const k = Math.min(1, dt * 30);
      v.u.uArmR.value += (r - v.u.uArmR.value) * k; v.u.uArmL.value += (l - v.u.uArmL.value) * k; v.u.uGuard.value += (guard - v.u.uGuard.value) * k;
      v.u.uGuardY.value += ((low ? -0.42 : 0.12) - v.u.uGuardY.value) * Math.min(1, dt * 18); v.u.uNet.value = f.hasNet === false && f.type && f.type.net ? 0 : 1;
    }
    syncFighter(f, dt, alpha, time) {
      const v = this._view(f), m = v.mesh;
      const x = f.px + (f.x - f.px) * alpha, y = f.py + (f.y - f.py) * alpha;
      let dpsi = f.psi - f.ppsi; dpsi = Math.atan2(Math.sin(dpsi), Math.cos(dpsi));
      const psi = f.ppsi + dpsi * alpha;
      this._place(m, x, y, 0, psi);
      const sp = Math.hypot(f.vx, f.vy);
      v.stride += dt * sp * 2.4; v.u.uStride.value = v.stride; v.u.uSwing.value += ((sp > 0.3 ? Math.min(0.75, sp * 0.22) : 0) - v.u.uSwing.value) * Math.min(1, dt * 14);
      if (!f.referee) this.pose(f, v, dt, false);
      else { v.u.uArmR.value = -0.6 - 1.2 * (f.staff || 0); v.u.uArmL.value = -0.2; }
      // down: laid on the sand; a wound tints the figure
      if (f.state === 'down' || f.vitality <= 0) { m.rotation.x = lerp(m.rotation.x, -1.45, Math.min(1, dt * 6)); m.position.y += 0.18; } else m.rotation.x = lerp(m.rotation.x, 0, Math.min(1, dt * 10));
      const recent = (f.age || 0) - (f.lastHit ? f.lastHit.t : -9);
      const t = f.lastHit && f.lastHit.res === 'hit' && recent < 0.18 ? 1 - recent / 0.18 : 0;
      v.u.uTint.value.setRGB(t * 0.6, 0, 0);
      m.visible = true;
    }
    hideOwn(f) { const v = this.views.get(f); if (v) v.mesh.visible = false; }
    syncBeast(b, dt, alpha) {
      let v = this.bviews.get(b);
      if (!v) {
        const u = C.fig.newUniforms(), mesh = this._mesh(C.fig.buildBeast(b.kind), C.fig.figureMaterial(u, this.clip), true); mesh.rotation.order = 'YXZ'; this.group.add(mesh);
        v = { mesh, u, stride: 0 }; this.bviews.set(b, v);
      }
      const m = v.mesh;
      if (b.state === 'cage') { m.visible = false; return; }
      m.visible = true;
      const x = b.px + (b.x - b.px) * alpha, y = b.py + (b.y - b.py) * alpha;
      this._place(m, x, y, b.rise || 0, b.psi);
      const sp = Math.hypot(b.vx, b.vy); v.stride += dt * sp * 1.4; v.u.uStride.value = v.stride; v.u.uSwing.value = sp > 0.3 ? 0.9 : 0;
      if (b.state === 'dead') { m.rotation.z = lerp(m.rotation.z, 1.55, Math.min(1, dt * 8)); m.position.y += 0.25; } else m.rotation.z = 0;
      m.rotation.x = b.kind === 'bear' && (b.state === 'windup' || b.state === 'swipe') ? -0.8 : 0;
    }
    syncProjectiles(list) {
      while (this.projMeshes.length < list.length) { const g = new C.Geo(); g.box(0, 0, 0, 0.05, 0.05, 1.3, P.timber); g.box(0, 0, 0.7, 0.06, 0.06, 0.2, P.armourIron); const m = this._mesh(g.geometry(), this._lambert(false), false); this.group.add(m); this.projMeshes.push(m); }
      this.projMeshes.forEach((m, i) => {
        const p = list[i]; if (!p) { m.visible = false; return; }
        m.visible = true; this.frame.toWorld(p.x, p.y, p.z, this.tmp); m.position.set(this.tmp.x, this.tmp.y, this.tmp.z);
        const f = this.frame, dir = { x: p.vx * f.c + p.vy * f.s, z: p.vx * f.s - p.vy * f.c };
        if (p.landed) { m.rotation.set(0.15, m.rotation.y, 0); m.position.y = f.Y + 0.1; }
        else { m.rotation.order = 'YXZ'; m.rotation.y = Math.atan2(dir.x, dir.z); m.rotation.x = -Math.atan2(p.vz, Math.hypot(p.vx, p.vy)); }
        m.scale.setScalar(p.kind === 'arrow' ? 0.7 : 1);
      });
    }
    /** Dark mouths under whatever is coming up. */
    setMasks(spots) {
      this.maskMeshes.forEach((m, i) => {
        const s = spots[i]; if (!s) { m.visible = false; return; }
        m.visible = true; this._place(m, s.x, s.y, 0.07, 0); m.scale.set(s.r * 2, 1, s.r * 2);
      });
    }
    removeUnused(liveF, liveB) {
      for (const [f, v] of this.views) if (!liveF.has(f)) { this.group.remove(v.mesh); v.mesh.geometry.dispose(); v.mesh.material.dispose(); this.views.delete(f); }
      for (const [b, v] of this.bviews) if (!liveB.has(b)) { this.group.remove(v.mesh); v.mesh.geometry.dispose(); v.mesh.material.dispose(); this.bviews.delete(b); }
    }

    /** The thrown net: on the sand, or over whoever it holds (list of { x, y, on }). */
    syncNets(list) {
      const M = this.netMeshes = this.netMeshes || [];
      while (M.length < list.length) { const m = this._mesh(C.fig.buildNet(), this._lambert(false), false); this.group.add(m); M.push(m); }
      M.forEach((m, i) => { const n = list[i]; m.visible = !!n; if (n) this._place(m, n.x, n.y, n.on ? 1.35 : 0.02, i); });
    }

    // ---- the view model --------------------------------------------------------------------------------------------
    setViewModel(f, variant) {
      if (this.vm) { this.group.remove(this.vm.mesh); this.vm.mesh.geometry.dispose(); this.vm.mesh.material.dispose(); this.vm = null; }
      if (!f) return;
      const u = C.fig.newUniforms(), mesh = this._mesh(C.fig.buildViewModel(f.typeKey, variant || null), C.fig.figureMaterial(u, null), false);
      mesh.renderOrder = 10; mesh.rotation.order = 'YXZ'; this.group.add(mesh); this.vm = { mesh, u, key: (variant || '') + f.typeKey, variant: variant || null, f };
    }
    /** Places the hands in front of the camera and poses them. Called after the camera is set. */
    syncViewModel(f, dt, hide) {
      const vm = this.vm; if (!vm) return;
      vm.mesh.visible = !hide && f.state !== 'down';
      if (!vm.mesh.visible) return;
      if (f.hitStop <= 0) this.pose(f, vm, dt, true);
      const cam = this.game.render.camera;
      const q = cam.quaternion, off = new THREE.Vector3(0.05, -0.2, -0.5).applyQuaternion(q);
      vm.mesh.scale.setScalar(0.5);
      vm.mesh.position.copy(cam.position).add(off);
      vm.mesh.quaternion.copy(q).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI));
      const bob = Math.hypot(f.vx, f.vy) > 0.5 ? 0.012 : 0;
      vm.mesh.position.y += Math.sin(f.age * 9) * bob;
      vm.u.uGuard.value *= 1.3;
    }

    // ---- cameras ---------------------------------------------------------------------------------------------------
    /** First person: the fighter's eyes at 1.62 m, looking along their heading with the mouse's pitch. */
    firstPerson(f, pitch, dt, extra) {
      const cam = this.game.render.camera, fr = this.frame;
      const x = f.px + (f.x - f.px) * (extra.alpha == null ? 1 : extra.alpha), y = f.py + (f.y - f.py) * (extra.alpha == null ? 1 : extra.alpha);
      const eye = R.body.eye - (f.state === 'down' ? 1.0 : f.state === 'rise' && f.t < R.knockdown.roll ? 0.8 : 0);      // a fall and a rise take a moment
      if (this.eyeOf !== f) { this.eyeOf = f; this.eye = eye; } this.eye += (eye - this.eye) * Math.min(1, dt * 9);
      fr.toWorld(x, y, this.eye, this.tmp);
      const d = fr.dir(extra.yaw != null ? extra.yaw : f.psi, {}), sh = this.shake;
      const p = pitch + (sh > 0 ? (Math.random() - 0.5) * sh * 0.017 : 0), cp = Math.cos(p);
      cam.position.set(this.tmp.x, this.tmp.y, this.tmp.z);
      cam.lookAt(this.tmp.x + d.x * cp * 10 + (sh > 0 ? (Math.random() - 0.5) * sh * 0.17 : 0), this.tmp.y + Math.sin(p) * 10, this.tmp.z + d.z * cp * 10);
      const fov = (extra.fov || 75) + (extra.run ? 4 : 0);
      if (Math.abs(cam.fov - fov) > 0.05) { cam.fov += (fov - cam.fov) * Math.min(1, dt * 8); cam.updateProjectionMatrix(); }
      if (extra.roll) cam.rotateZ(extra.roll);
    }
    /** From a seat: the spectator's view; v = { seat, yaw, pitch, follow, zoom }, yaw a world angle from +z towards +x. */
    spectate(dt, v, target) {
      const cam = this.game.render.camera, p = this.seatPoint(v.seat);
      if (v.follow && target) {
        const dx = target.x - p.x, dz = target.z - p.z, dy = target.y - p.y, h = Math.hypot(dx, dz);
        let dyaw = Math.atan2(dx, dz) - v.yaw; dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
        const k = 1 - Math.exp(-dt * 3.5); v.yaw += dyaw * k; v.pitch += (Math.atan2(dy, h) - v.pitch) * k;
      }
      v.pitch = Math.max(-1.2, Math.min(1.2, v.pitch));
      const cp = Math.cos(v.pitch);
      cam.position.set(p.x, p.y, p.z); cam.lookAt(p.x + Math.sin(v.yaw) * cp * 10, p.y + Math.sin(v.pitch) * 10, p.z + Math.cos(v.yaw) * cp * 10);
      const fov = v.zoom ? 22 : (v.follow ? 46 : 62);
      if (Math.abs(cam.fov - fov) > 0.05) { cam.fov += (fov - cam.fov) * Math.min(1, dt * 6); cam.updateProjectionMatrix(); }
    }
    /** A slow look across the sand, behind the menus. */
    overview(t) {
      const cam = this.game.render.camera, f = this.frame;
      const p = f.toWorld(-this.arena.a * 0.55 + 6 * Math.sin(t * 0.1), -this.arena.b * 0.5, 6.5 + Math.sin(t * 0.07), {}), q = f.toWorld(this.arena.a * 0.15, this.arena.b * 0.1, 1.5, {});
      cam.position.set(p.x, p.y, p.z); cam.lookAt(q.x, q.y, q.z);
      if (Math.abs(cam.fov - 60) > 0.1) { cam.fov = 60; cam.updateProjectionMatrix(); }
    }
    /** A world point of the floor at height z (for the spectator's follow target). */
    worldPoint(x, y, z) { return this.frame.toWorld(x, y, z, {}); }

    setMood(level, secs, time) {
      for (let i = 0; i < this.mood.length; i++) this.mood[i] = secs ? secs[i] : level;
      this.crowdU.uTime.value = time; this.crowdU.uGlobal.value = level;
    }
    restoreCamera() { const cam = this.game.render.camera; if (this._fov != null) { cam.fov = this._fov; cam.updateProjectionMatrix(); } }
    dispose() {
      this.game.render.canopyShadow(this.velarium, false);
      if (this.renderer) this.renderer.localClippingEnabled = this._lc;
      this.game.world.destroy(this.entity);     // RenderSync removes the group and frees its geometry
    }
  }

  C.Frame = Frame; C.Stage = Stage;
})(window.Rome);
