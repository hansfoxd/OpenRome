/**
 * LivedInField: draws the things at the windows near the camera (world/livedin.js). Every kind has one
 * geometry and one instanced mesh, as the doors have (render/doors.js). Only what is within `reach` and in view is in it, so
 * the cost is a few hundred copies wherever one stands. Nothing pops: towards the edge of the reach a thing shrinks into
 * its wall, and what is taken in or put out by day does the same in a second.
 */
(function (Rome) {
  'use strict';

  const settings = {
    reach: 105, fade: 30, // m from the eye to which things are drawn, and over which they shrink away
    step: 8, // m the camera moves before those in reach are looked for again
    look: 1, // s between looks at the hour and the weather
    pace: 1.4, // a second: how fast a thing is put out or taken in
    cap: 48, // copies a mesh has room for at first
    margin: 1.6, // m round the middle of a thing that may show
  };
  const frustum = new THREE.Frustum(), m4 = new THREE.Matrix4(), ball = new THREE.Sphere(new THREE.Vector3(), settings.margin);

  class LivedInField {
    constructor(render, factories) {
      this.render = render;
      this.factories = factories;
      this.reach = 1; // the quality setting's factor
      this.kinds = new Map(); // name -> { mesh, id (entity), cap, n, flat }
      this.near = []; // the things in reach
      this._at = null;
      this._turn = -1;
      this._since = 1e9;
      this._moving = false; // something is being put out or taken in
      this._seen = new Float32Array(32); // the view that was drawn last
      for (const name in Rome.livedin.KINDS) this._make(name);
    }

    /** The graphics preset's factor on how far things are drawn (ui/quality.js). */
    setQuality(reach) {
      this.reach = reach;
      this._at = null;
    }

    _make(name) {
      const kind = Rome.livedin.KINDS[name], mb = new Rome.massing.MeshBuilder(), s = new Rome.propkit.Shaper(mb);
      s.floor = -1e9; // nothing here stands on the ground
      kind.draw(s);
      const k = { geometry: mb.build(null, true).geometry, sway: !!kind.sway, flat: !!kind.flat, mesh: null, id: 0, cap: 0, n: 0 };
      this.kinds.set(name, k);
      this._grow(k, settings.cap);
    }

    _grow(k, cap) {
      const old = k.mesh;
      const mesh = (k.mesh = new THREE.InstancedMesh(k.geometry, this.render.propMaterial, cap));
      if (old) { mesh.instanceMatrix.array.set(old.instanceMatrix.array); this.factories.world.destroy(k.id); }
      k.cap = cap;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false; // the copies stand all round
      mesh.count = 0;
      mesh.visible = false;
      mesh.userData.noFarShadow = true;
      mesh.userData.castShadow = k.sway; // bedding and blinds; the shadow of a pot on its own sill is not worth a draw call
      mesh.raycast = () => {}; // the crosshair looks through to the house
      if (k.sway) mesh.customDepthMaterial = Rome.textures.swayDepth();
      k.id = this.factories.livedInField(mesh);
    }

    /** Looks which things are in reach of the camera at `p`. */
    _find(p) {
      const R = settings.reach * this.reach + settings.step, S = Rome.livedin.store;
      this.near.length = 0;
      for (const c of S.chunks.values()) {
        if (Math.hypot(c.x - p.x, c.z - p.z) > R + 150) continue; // no two points of a chunk and its houses are further apart
        if (!c.things) c.things = Rome.livedin.things(c.nooks);
        for (const it of c.things) if (Math.abs(it.x - p.x) < R && Math.abs(it.z - p.z) < R && Math.hypot(it.x - p.x, it.y - p.y, it.z - p.z) < R) this.near.push(it);
      }
      this._at = [p.x, p.y, p.z];
      this._turn = S.turn;
    }

    update(dt, sky) {
      const cam = this.render.camera, p = cam.position, was = this._at;
      const moved = !was || this._turn !== Rome.livedin.store.turn || Math.hypot(p.x - was[0], p.y - was[1], p.z - was[2]) > settings.step;
      if (moved) this._find(p);
      this._since += dt;
      if (moved || this._since > settings.look) {
        this._since = 0;
        for (const it of this.near) {
          const goal = +Rome.livedin.isOut(it, sky, this.render.sunDirection);
          if (goal === it.goal) continue;
          if (it.goal < 0) it.s = goal; else this._moving = true; // as it is when one comes near
          it.goal = goal;
        }
      }
      if (this._moving) {
        this._moving = false;
        for (const it of this.near) if (it.s !== it.goal) { it.s += Math.max(-1, Math.min(1, (it.goal - it.s) * 1e6)) * Math.min(Math.abs(it.goal - it.s), dt * settings.pace); this._moving = true; }
      } else if (!moved && !this._turned(cam)) return;
      this._turned(cam);
      this._fill(cam);
    }

    /** Has the view changed since it was asked last? */
    _turned(cam) {
      cam.updateMatrixWorld();
      const a = cam.matrixWorld.elements, b = cam.projectionMatrix.elements, s = this._seen;
      let same = true;
      for (let i = 0; i < 16; i++) { if (Math.abs(s[i] - a[i]) > 1e-4 || Math.abs(s[i + 16] - b[i]) > 1e-4) same = false; s[i] = a[i]; s[i + 16] = b[i]; }
      return !same;
    }

    /** Writes the copies that are in view. */
    _fill(cam) {
      const p = cam.position, R = settings.reach * this.reach, F = Math.min(R, settings.fade * this.reach);
      frustum.setFromProjectionMatrix(m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
      for (const k of this.kinds.values()) k.n = 0;
      for (const it of this.near) {
        if (it.s <= 0) continue;
        const dx = it.x - p.x, dy = it.y - p.y, dz = it.z - p.z;
        const e = Math.min(1, (R - Math.sqrt(dx * dx + dy * dy + dz * dz)) / F) * it.s;
        if (e <= 0.01 || dx * it.ox + dz * it.oz > 1) continue; // gone, or on the far side of its house
        ball.center.set(it.x, it.y, it.z);
        if (!frustum.intersectsSphere(ball)) continue;
        const k = this.kinds.get(it.kind);
        if (k.n === k.cap) this._grow(k, k.cap * 2);
        const a = k.mesh.instanceMatrix.array, o = k.n++ * 16, sx = it.sx * e, sy = it.sy * e, sz = k.flat ? 1 : e;
        a[o] = -it.oz * sx; a[o + 1] = 0; a[o + 2] = it.ox * sx; a[o + 3] = 0;
        a[o + 4] = 0; a[o + 5] = sy; a[o + 6] = 0; a[o + 7] = 0;
        a[o + 8] = -it.ox * sz; a[o + 9] = 0; a[o + 10] = -it.oz * sz; a[o + 11] = 0;
        a[o + 12] = it.x; a[o + 13] = it.y; a[o + 14] = it.z; a[o + 15] = 1;
      }
      for (const k of this.kinds.values()) {
        k.mesh.count = k.n;
        k.mesh.visible = k.n > 0;
        if (k.n) k.mesh.instanceMatrix.needsUpdate = true;
      }
    }
  }

  Rome.LivedInField = LivedInField;
  Rome.livedInSettings = settings;
})(window.Rome);
