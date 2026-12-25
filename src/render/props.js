/**
 * PropField: draws the props set down by hand (`props` records). There can be thousands, of
 * a hundred kinds, and they are moved about in the builder, so they are not merged into the chunks: every kind has one
 * geometry (world/propkit.js) and one instanced mesh that holds the copies near the camera, however many chunks they
 * stand in. A prop costs one matrix, a kind one draw call, and moving one builds nothing again. A small thing is
 * dropped sooner than a large one (`reach`). Of the copies near the camera only those are drawn that are in view or throw
 * a shadow into it (`_see`): they come first in the mesh, and a ray still meets the others.
 *
 * The field also knows where a prop stands (its height over the ground, the tilt of a cart on a slope), stops the player
 * at the solid ones near them, lights the fires and lists them for render/lamplight.js, and finds the surface, the wall or
 * the ceiling at a pointer for the builder (ecs/systems/propedit.js). PropSystem (ecs/systems/props.js) calls `update` each frame.
 */
(function (Rome) {
  'use strict';

  const settings = {
    perMetre: 90, // m a prop is drawn to, for each metre of its longest side
    least: 90, most: 480, // and the limits of that
    step: 12, // m the camera moves before the copies are picked again
    solid: 90, // m within which props stop the player
    fires: 350, // m within which fires burn
    lamps: 130, // m within which they are listed for the light they throw
    clear: 0.4, // m in front of a wall that something set down on it stands
    margin: 12, // degrees round the view that count as in it, so that the copies are not sorted again for every turn of the head
    walk: 2, // m the camera moves before they are sorted again
    shade: 160, // m, the longest shadow that is looked for
  };
  const EMPTY = [];
  const m4 = new THREE.Matrix4();
  const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();
  const DEG = Math.PI / 180;

  /** Where the camera looks: { p, q, up, side (half angles), light }. */
  const viewOf = (cam, light) => {
    const e = cam.projectionMatrix.elements;
    return { p: cam.position.clone(), q: cam.quaternion.clone(), up: Math.atan((1 + Math.abs(e[9])) / e[5]), side: Math.atan((1 + Math.abs(e[8])) / e[0]), light: light.clone() };
  };

  class PropField {
    constructor(plan, terrain, render, collision, particles) {
      Object.assign(this, { plan, terrain, render, collision, particles });
      this.factories = null; // set by game.js: creates the entities that carry the meshes
      this.kinds = new Map(); // key (and the look of a person) -> { shape, reach, mesh, id (entity), cap, near: [entry] }
      this.cells = new Map(); // chunk key -> { key, x, z, list: [entry], solid, fires }
      this.entries = new Map(); // record -> entry { rec, kind, cell, m, x, y, z, slot }
      this.ghost = null; // the entry of the prop in the hand, not a record yet: drawn see-through by a mesh of its own
      this.ghostOk = true; // it can stand where it is
      this._ghostMesh = null;
      this.reach = 1; // the quality setting's factor
      this.lamps = EMPTY; // what burns near the camera: { x, y, z, s (strength), dusk, e, wall }; a new list whenever it changes
      this._at = null;
      this._view = null; // the view that the copies are sorted for
      render.viewers.push((cam) => this._see(cam));
      this._dirty = true;
      this._ray = new THREE.Raycaster();
      if (plan.ties) plan.ties.ground = terrain; // also while the ground is shaped by hand
      this.refresh();
    }

    get count() { return this.entries.size; }
    /** m from the eye within which `lamps` lists what burns. */
    get reachOfLamps() { return settings.lamps; }

    /** The graphics preset's factor on how far props are drawn (ui/quality.js). */
    setQuality(reach) {
      this.reach = reach;
      this._dirty = true;
    }

    /** How many records stand in the chunk of world (x, z). */
    countAt(x, z) {
      const c = this.cells.get(this._key(x, z));
      return c ? c.list.length : 0;
    }

    _key(x, z) { return this.plan.chunkCol(x) + ',' + this.plan.chunkRow(z); }

    /** Files all records again, after some were added, removed or changed. */
    refresh() {
      if (this.plan.ties) this.plan.ties.settle();
      const old = this.entries;
      this.entries = new Map();
      const was = this.cells;
      this.cells = new Map();
      for (const rec of this.plan.records('props')) {
        const kind = Rome.schema.isPoint(rec.position) && this.plan.built(rec.position[0], rec.position[1]) && this._kind(rec);
        if (!kind) continue;
        const e = old.get(rec) || { rec, m: new Float32Array(16), slot: -1, changed: true };
        const before = e.m.join();
        if (e.kind !== kind) e.changed = true;
        e.kind = kind;
        this._place(e);
        if (e.m.join() !== before) e.changed = true;
        this.entries.set(rec, e);
        this._cell(rec.position).list.push(e);
      }
      // A chunk whose props are all as they were stays solid as it is: making one solid again takes some ms.
      for (const [key, w] of was) {
        const c = this.cells.get(key);
        if (c && c.list.length === w.list.length && c.list.every((e, i) => e === w.list[i] && !e.changed)) { c.solid = w.solid; c.fires = w.fires; } else this._quench(key, w);
      }
      for (const e of this.entries.values()) e.changed = false;
      this._dirty = true;
    }

    _cell(p) {
      const key = this._key(p[0], p[1]);
      let c = this.cells.get(key);
      if (!c) {
        const at = this.plan.chunkCentre(this.plan.chunkCol(p[0]), this.plan.chunkRow(p[1]));
        this.cells.set(key, (c = { key, x: at[0], z: at[1], list: [], solid: false, fires: false }));
      }
      return c;
    }

    /** The kind that `rec` is a copy of. A person is one kind for each set of clothes, a lamp for each length of chain and for when it burns. */
    _kind(rec) {
      const about = Rome.propKinds.get(rec.type), look = about && about.person ? rec.look || 1 : 0;
      const dusk = Rome.propKinds.dusk(rec), drop = about && about.mount === 'ceiling' ? rec.drop || Rome.propkit.CHAIN : 0;
      const key = [rec.type, look || '', dusk ? 'dusk' : '', drop || ''].join(' ');
      let k = this.kinds.get(key);
      if (k) return k;
      const shape = Rome.propkit.template(rec.type, look, { dusk, drop });
      if (!shape) return null;
      const b = shape.box, mid = (b.y0 + b.y1) / 2, size = Math.max(b.x1 - b.x0, drop ? -b.y0 : b.y1, b.z1 - b.z0);
      k = { key, about, shape, dusk, drop, reach: Math.max(settings.least, Math.min(settings.most, size * settings.perMetre)), mesh: null, id: 0, cap: 0, near: [], seen: 0,
        mid, round: Math.hypot(Math.max(-b.x0, b.x1), (b.y1 - b.y0) / 2, Math.max(-b.z0, b.z1)), top: b.y1 }; // `near`: the first `seen` are drawn
      this.kinds.set(key, k);
      return k;
    }

    /** The matrix of entry `e` from its record: position, heading, scale, height, and the lie of the ground for what lies on it. */
    _place(e) {
      const r = e.rec, [x, z] = r.position, T = this.terrain, k = r.scale || 1;
      const h = ((r.headingDeg || 0) * Math.PI) / 180, c = Math.cos(h), s = Math.sin(h);
      let y = T.heightAt(x, z) + (r.lift || 0);
      X.set(c, 0, s); Z.set(-s, 0, c); Y.set(0, 1, 0);
      if (e.kind.about.lie) {
        const b = e.kind.shape.box, a = Math.max(0.3, ((b.x1 - b.x0) / 2) * k), d = Math.max(0.3, ((b.z1 - b.z0) / 2) * k);
        const xa = T.heightAt(x + c * a, z + s * a), xb = T.heightAt(x - c * a, z - s * a);
        const za = T.heightAt(x - s * d, z + c * d), zb = T.heightAt(x + s * d, z - c * d);
        X.y = (xa - xb) / (2 * a); Z.y = (za - zb) / (2 * d);
        y = (xa + xb + za + zb) / 4 + (r.lift || 0);
        X.normalize();
        Y.crossVectors(Z, X).normalize();
        Z.crossVectors(X, Y);
      }
      m4.makeBasis(X.multiplyScalar(k), Y.multiplyScalar(k), Z.multiplyScalar(k)).setPosition(x, y, z);
      m4.toArray(e.m);
      e.x = x; e.y = y; e.z = z;
    }

    /** Something else was moved, turned or raised: the props that are tied to it go with it. `live`: while it is dragged. */
    follow(live) {
      const moved = this.plan.ties ? this.plan.ties.settle() : [];
      if (!moved.length) return;
      if (live) for (const rec of moved) this.moved(rec); else this.refresh();
    }

    /** `rec` was changed in place, and nothing else: only its own copy is moved. For dragging. */
    moved(rec) {
      const e = this.entries.get(rec);
      if (!e) return;
      this._place(e);
      e.changed = true;
      const k = e.kind;
      if (k.about.fire) this._relit = true;
      if (e.slot < 0 || !k.mesh) { this._dirty = true; return; }
      k.mesh.instanceMatrix.array.set(e.m, e.slot * 16);
      k.mesh.instanceMatrix.needsUpdate = true;
      k.mesh.boundingSphere = null;
      this._view = null;
    }

    /** Shows a prop that is not in the plan yet: `rec` as a record, or null for none. `ok`: false if it cannot stand there. */
    setGhost(rec, ok) {
      const kind = rec && this._kind(rec);
      if ((kind || (this.ghost && this.ghost.kind) || { about: EMPTY }).about.fire) this._relit = true;
      if (!kind) {
        this.ghost = null;
        if (this._ghostMesh) this._ghostMesh.visible = false;
        return;
      }
      this.ghost = { rec, kind, m: new Float32Array(16) };
      this._place(this.ghost);
      const mesh = this._ghostMesh || (this._ghostMesh = this._makeGhost(kind.shape.geometry));
      mesh.geometry = kind.shape.geometry;
      mesh.matrix.fromArray(this.ghost.m);
      mesh.matrixWorldNeedsUpdate = true;
      mesh.visible = true;
      this.ghostOk = ok;
      mesh.material.color.setHex(ok ? Rome.palette.roadHandle : Rome.palette.gizmoX);
      mesh.material.emissive.setHex(ok ? 0 : Rome.palette.gizmoX).multiplyScalar(0.35);
    }

    _makeGhost(geometry) {
      const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, transparent: true, opacity: 0.68 }));
      mesh.matrixAutoUpdate = false;
      mesh.frustumCulled = false;
      mesh.raycast = () => {}; // the pointer looks through it
      mesh.userData.noFarShadow = true;
      mesh.userData.castShadow = false;
      mesh.userData.sign = true;
      this.factories.propField(mesh);
      return mesh;
    }

    /** Where a prop stands and how much room it takes: { x, y, z, r, heading }, or null. `rec` of the plan or the ghost's. */
    footOf(rec) {
      const e = this.ghost && this.ghost.rec === rec ? this.ghost : this.entries.get(rec);
      if (!e) return null;
      const b = e.kind.shape.box, k = rec.scale || 1;
      // what hangs has it under it
      return { x: e.x, y: e.y + (e.kind.drop ? b.y0 * k : 0), z: e.z, r: Math.max(0.2, Math.max(b.x1, -b.x0, b.z1, -b.z0) * k), top: b.y1 * k, heading: rec.headingDeg || 0 };
    }

    // ---------------------------------------------------------------- each frame

    update(cam) {
      this._breathe();
      const p = this._at;
      if (this._dirty || !p || Math.hypot(cam.x - p[0], cam.y - p[1], cam.z - p[2]) >= settings.step) {
        this._dirty = false;
        this._at = [cam.x, cam.y, cam.z];
        this._pack(cam);
        this._relit = true;
      }
      if (this._relit) this._light(cam);
    }

    /** Lists what burns near the camera, the lamp in the hand too. */
    _light(cam) {
      this._relit = false;
      const list = [], add = (e) => {
        const { fire, light } = e.kind.about;
        if (!fire || Math.hypot(e.x - cam.x, e.y - cam.y, e.z - cam.z) > Math.min(e.rec.within || 1e9, settings.lamps)) return;
        const k = e.rec.scale || 1, [x, y, z] = this._flame(e), n = Math.hypot(e.m[8], e.m[10]) || 1;
        // on a wall: the way it looks, and how far the flame is from it
        const wall = e.kind.about.mount === 'wall' ? [-e.m[8] / n, -e.m[10] / n, -fire[2] * k] : null;
        list.push({ x, y, z, s: (light || fire[1] / 1.7) * k, dusk: e.kind.dusk, wall, e });
      };
      for (const c of this.cells.values()) if (Math.hypot(c.x - cam.x, c.z - cam.z) < settings.lamps + this.plan.chunkSize) c.list.forEach(add);
      if (this.ghost) add(this.ghost);
      if (list.length || this.lamps.length) this.lamps = list;
    }

    /** Where the flame of entry `e` is. */
    _flame(e) {
      const [h, , z, x] = e.kind.about.fire;
      return new THREE.Vector3(x || 0, h - e.kind.drop, z || 0).applyMatrix4(m4.fromArray(e.m)).toArray();
    }

    /**
     * The floor round the foot of lamp `l` ({ x, y, z, wall, e: whose it is }), `far` metres from the eye: { y, dx, dz (its slope), roofed }, or null while it
     * is not known. The table that a lamp stands on is not it. It is looked for once, and again from close by, when all that
     * stands there is drawn; for one lamp in a frame.
     */
    floorUnder(l, far) {
      const e = l.e, near = far < 40;
      if (e.floor && (e.floor.near || !near) && e.floor.x === l.x && e.floor.z === l.z && e.floor.h === l.y) return e.floor;
      const now = Rome.clock.t;
      if (this._floorAt === now) return e.floor || null;
      this._floorAt = now;
      // a lamp on a wall has a floor in front of it only
      const found = (l.wall ? [l.wall] : [[1, 0], [-0.5, 0.87], [-0.5, -0.87]]).map(([a, b]) => {
        const x = l.x + a, z = l.z + b;
        return this.terrain.heightAt(x, z) + this.liftAt(x, z, l.y - 0.05, e.rec);
      }).sort((a, b) => a - b);
      const T = this.terrain, y = found[found.length >> 1], bare = Math.abs(y - T.heightAt(l.x, l.z)) < 0.12;
      const roofed = !!(e.kind && e.kind.drop) || this.ceilingOver(l.x, l.z, l.y + 0.1, e.rec) !== null;
      e.floor = { x: l.x, z: l.z, h: l.y, near, roofed, y: bare ? Math.max(y, T.heightAt(l.x, l.z)) : y,
        dx: bare ? (T.heightAt(l.x + 1, l.z) - T.heightAt(l.x - 1, l.z)) / 2 : 0, dz: bare ? (T.heightAt(l.x, l.z + 1) - T.heightAt(l.x, l.z - 1)) / 2 : 0 };
      return e.floor;
    }

    /** Those that breathe rise and fall a little, some twenty times a minute, from the ground up. */
    _breathe() {
      for (const k of this.kinds.values()) {
        if (!k.about.breath || !k.near.length || !k.mesh) continue;
        const a = k.mesh.instanceMatrix.array, t = Rome.clock.t * 2;
        k.near.forEach((e, i) => { const s = 1 + (k.about.breath * (1 + Math.sin(t + i))) / 2; for (let j = 4; j < 7; j++) a[i * 16 + j] = e.m[j] * s; });
        k.mesh.instanceMatrix.needsUpdate = true;
      }
    }

    /** Picks the copies near enough to draw, and which cells are solid and burning. */
    _pack(cam) {
      for (const k of this.kinds.values()) k.near.length = 0;
      const far = settings.most * this.reach + this.plan.chunkSize;
      for (const c of this.cells.values()) {
        const d = Math.hypot(c.x - cam.x, c.z - cam.z), h = Math.abs(cam.y - (c.list[0] ? c.list[0].y : 0));
        this._stand(c, Math.max(d, h));
        const shown = Math.hypot(d, h) < far;
        for (const e of c.list) {
          e.slot = -1;
          const r = shown ? Math.min(e.rec.within || 1e9, e.kind.reach * this.reach * Math.max(1, e.rec.scale || 1)) : 0;
          const dx = e.x - cam.x, dy = e.y - cam.y, dz = e.z - cam.z;
          if (dx * dx + dy * dy + dz * dz < r * r) e.kind.near.push(e);
        }
      }
      for (const k of this.kinds.values()) this._fill(k);
      this._view = null;
    }

    /**
     * Sorts the copies near the camera into those to draw and the others, just before a picture is taken: what is in view, `margin`
     * round it, or throws its shadow there. Kept until the camera has turned, zoomed or walked too far for that margin.
     */
    _see(cam) {
      const now = viewOf(cam, this.render.sunDirection), was = this._view, M = settings.margin * DEG;
      // How far the edge of the view may have come out of what was sorted; an angle counts for less towards the corners.
      if (was && was.q.angleTo(now.q) + Math.max(0, now.up - was.up) + Math.max(0, now.side - was.side) < M / 2 &&
        was.up - now.up < M && was.p.distanceTo(now.p) < settings.walk && was.light.dot(now.light) > 0.9998) return;
      this._view = now;
      // The four sides of the view, looking inwards: [x, y, z, how far in the eye is].
      const planes = [], p = now.p;
      for (const [half, x, y] of [[now.side + M, 1, 0], [now.side + M, -1, 0], [now.up + M, 0, 1], [now.up + M, 0, -1]]) {
        if (half > 85 * DEG) continue;
        const n = X.set(x * Math.cos(half), y * Math.cos(half), -Math.sin(half)).applyQuaternion(now.q);
        planes.push([n.x, n.y, n.z, n.dot(p)]);
      }
      const { x: lx, y: ly, z: lz } = now.light, low = Math.max(0.05, ly);
      for (const k of this.kinds.values()) {
        const n = k.near.length;
        if (!n || !k.mesh) continue;
        let seen = 0, moved = false;
        for (let i = 0; i < n; i++) {
          const e = k.near[i], m = e.m, size = e.rec.scale || 1, r = k.round * size + settings.walk;
          const cx = m[12] + m[4] * k.mid, cy = m[13] + m[5] * k.mid, cz = m[14] + m[6] * k.mid;
          const far = Math.min(settings.shade, (Math.max(0, e.rec.lift || 0) + Math.max(0, k.top) * size + 3) / low); // to the end of its shadow
          e.seen = true;
          for (const [a, b, c, d] of planes) {
            const s = a * cx + b * cy + c * cz - d;
            if (s < -r && s - (a * lx + b * ly + c * lz) * far < -r) { e.seen = false; break; }
          }
          if (e.seen) seen++;
          if (e.seen !== i < k.seen) moved = true;
        }
        if (!moved) continue;
        const a = k.mesh.instanceMatrix.array, rest = [];
        let i = 0;
        for (const e of k.near.splice(0)) { if (e.seen) { k.near.push(e); a.set(e.m, i * 16); e.slot = i++; } else rest.push(e); }
        for (const e of rest) { k.near.push(e); a.set(e.m, i * 16); e.slot = i++; }
        k.mesh.count = k.seen = seen;
        k.mesh.visible = seen > 0;
        k.mesh.instanceMatrix.needsUpdate = true;
      }
    }

    _fill(k) {
      const n = k.near.length;
      if (!k.mesh && !n) return;
      if (n > k.cap) this._grow(k, n);
      const mesh = k.mesh, a = mesh.instanceMatrix.array;
      for (let i = 0; i < n; i++) { k.near[i].slot = i; a.set(k.near[i].m, i * 16); }
      mesh.count = k.seen = n;
      mesh.visible = n > 0;
      mesh.boundingSphere = null;
      mesh.instanceMatrix.needsUpdate = true;
    }

    /** A mesh with room for `n` copies in place of the one there was. */
    _grow(k, n) {
      if (k.id) this.factories.world.destroy(k.id);
      k.cap = Math.max(8, Math.ceil(n * 1.5));
      const mesh = (k.mesh = new THREE.InstancedMesh(k.shape.geometry, this.render.propMaterial, k.cap));
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false; // the copies stand all round
      mesh.userData.noFarShadow = true; // too small for the coarse map
      mesh.raycast = (ray, out) => { // the ones out of view too
        const n = mesh.count;
        mesh.count = k.near.length;
        THREE.InstancedMesh.prototype.raycast.call(mesh, ray, out);
        mesh.count = n;
      };
      mesh.userData.recordAt = (i) => (!k.near[i] ? null : { kind: 'props', id: k.near[i].rec.id });
      k.id = this.factories.propField(mesh);
    }

    /** Makes the props of cell `c`, `d` metres away, solid, and lights its fires; or takes both away. */
    _stand(c, d) {
      const solid = d < settings.solid + this.plan.chunkSize, fires = d < settings.fires;
      if (solid !== c.solid) {
        c.solid = solid;
        if (!solid) this.collision.remove('props:' + c.key);
        else {
          const out = [];
          const v = new THREE.Vector3();
          for (const e of c.list) {
            const hard = e.kind.shape.hard;
            if (!hard) continue;
            m4.fromArray(e.m);
            for (let i = 0; i < hard.length; i += 3) { v.set(hard[i], hard[i + 1], hard[i + 2]).applyMatrix4(m4); out.push(v.x, v.y, v.z); }
          }
          this.collision.add('props:' + c.key, new Float32Array(out));
        }
      }
      if (fires !== c.fires) {
        c.fires = fires;
        const list = [];
        for (const e of fires ? c.list : EMPTY) {
          const { fire, smoke } = e.kind.about, k = e.rec.scale || 1;
          if (fire) { const [x, y, z] = this._flame(e); list.push({ t: 'lamp', x, y, z, s: fire[1] * k, prop: true, day: !e.kind.dusk }); }
          if (smoke) list.push(Object.assign({ t: 'smoke', x: e.x, y: e.y + e.kind.shape.box.y1 * k, z: e.z }, Rome.emitters.PLUME[smoke]));
        }
        this.particles.set('props:' + c.key, list, true);
      }
    }

    _quench(key, c) {
      if (c.solid) this.collision.remove('props:' + key);
      if (c.fires) this.particles.remove('props:' + key);
    }

    // ---------------------------------------------------------------- for the builder

    /** The first surface along a ray that is not `except` (a record, or `{ through: true }`: no prop and no fence): three.js's hit, or null. */
    _first(o, d, far, except) {
      const ray = this._ray;
      ray.ray.origin.fromArray(o);
      ray.ray.direction.fromArray(d);
      ray.near = 0;
      ray.far = far;
      for (const hit of Rome.picking.hits(ray, this.render.pickables())) {
        const u = hit.object.userData;
        if (u.recordAt) {
          const r = u.recordAt(hit.instanceId);
          if (r && !(except && (except.through || r.id === except.id))) return hit;
        } else if (hit.object.isMesh && u.owners && u.owners.length && !(u.fences && except && except.through)) return hit;
      }
      return null;
    }

    /**
     * What the pointer's ray `{ o, d }` is on, for setting something down there: { x, y, z, on, wall, under }, or null.
     * `on`: the id of the prop it is, if it is one; `wall`: for something upright, where on it { x, y, z } and the way it looks,
     * `heading`; `under`: it is a ceiling.
     */
    surfaceAlong(ray, except) {
      const hit = this._first(ray.o, ray.d, 120, except) || this._first(ray.o, ray.d, 1500, except);
      if (!hit) return null;
      const { x, y, z } = hit.point, copy = hit.object.userData.recordAt, on = copy ? copy(hit.instanceId).id : '';
      const n = hit.face ? hit.face.normal.clone() : null;
      if (!n) return { x, y, z, on };
      if (copy) { hit.object.getMatrixAt(hit.instanceId, m4); n.transformDirection(m4); }
      if (Math.abs(n.y) > 0.5) return { x, y, z, on, under: n.y < 0 };
      const side = (n.x * ray.d[0] + n.z * ray.d[2] > 0 ? -1 : 1) / (Math.hypot(n.x, n.z) || 1), a = n.x * side, b = n.z * side;
      const wall = { x, y, z, heading: (Math.atan2(a, -b) * 180) / Math.PI };
      if (copy) return { x, y, z, on, wall };
      // on a wall: in front of it, not inside
      return { x: x + a * settings.clear, y, z: z + b * settings.clear, on, wall };
    }

    /** The height of the ceiling over (x, z), looked for from height `y` up, or null if there is only the sky. */
    ceilingOver(x, z, y, except) {
      for (let i = 0; i < 4; i++) {
        const hit = this._first([x, y, z], [0, 1, 0], 60, except), copy = hit && hit.object.userData.recordAt;
        if (!hit) return null;
        const rec = copy && this.plan.get('props', copy(hit.instanceId).id), kind = rec && Rome.propKinds.get(rec.type);
        if (!kind || kind.mount !== 'ceiling') return hit.point.y;
        y = this.entries.get(rec).y + 0.05; // not from another lamp that hangs there: on from its hook
      }
      return null;
    }

    /** Height above the terrain of the highest surface at (x, z) that is not above `y`: a floor, a step, the top of a crate. */
    liftAt(x, z, y, except) {
      const ground = this.terrain.heightAt(x, z);
      const hit = this._first([x, Math.max(y, ground) + 0.02, z], [0, -1, 0], Math.max(y, ground) - ground + 1.5, except);
      return hit ? hit.point.y - ground : 0;
    }
  }

  Rome.PropField = PropField;
  Rome.propSettings = settings;
})(window.Rome);
