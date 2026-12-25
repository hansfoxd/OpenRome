/**
 * FenceField: draws the fences drawn in the builder (`fences` records; their course and shapes are in world/fencing.js). What
 * stands in one chunk is one mesh, made when the camera comes near and dropped when it has gone, and stops whoever walks there; so
 * the crowd goes round a fence and through its openings by itself (world/footing.js). After a change only the chunks are made
 * again in which something looks otherwise. The fence that is being drawn or dragged is taken out of them and drawn by a mesh of
 * its own (`hold`), so that it can follow the pointer.
 *
 * `measure` finds what a fence stands on: the ground, or the steps and floors over it. FenceSystem (ecs/systems/fences.js) calls `update`.
 */
(function (Rome) {
  'use strict';

  const settings = {
    far: 420, // m a fence is drawn to
    solid: 90, // m within which it stops people
    step: 12, // m the camera moves before the chunks are looked over again
    each: 2, // chunks that are made in one frame
  };
  const CLIMB = 0.8; // m the ground under a fence may rise from one post to the next, and
  const STEEP = 0.9; // so much for each metre between them, before it is something else that stands there
  const FLAT = 0.045; // m: a lift below this is none: the drawn ground and paving lie a little over the bare ground
  const SAME = 0.12; // m: posts of two fences this near are one post
  const PAST = { through: true }; // for `liftAt` of render/props.js: fences and props are looked through

  class FenceField {
    constructor(plan, terrain, render, collision, props) {
      Object.assign(this, { plan, terrain, render, collision, props });
      this.factories = null; // set by game.js: creates the entities that carry the meshes
      this.reach = 1; // the quality setting's factor
      this.made = new Map(); // record -> { key, S, pieces, solids }: its shape for as long as neither it nor the ground changes
      this.cells = new Map(); // chunk key -> { key, x, z, parts, sig, id (entity), drawn, solid }
      this.held = null; // what the hand has: { rec, e, out }, see `hold`
      this._hand = null; // its mesh
      this._at = null;
      this._dirty = true;
      this.refresh();
    }

    setQuality(reach) {
      this.reach = reach;
      this._dirty = true;
    }

    _entry(rec) {
      const key = this.terrain.rev + JSON.stringify(rec), was = this.made.get(rec);
      if (was && was.key === key) return was;
      const S = Rome.fencing.shape(rec, this.terrain);
      return { key, S, pieces: Rome.fencing.pieces(S), solids: Rome.fencing.solids(S) };
    }

    /** Files all fences again, after some were added, removed or changed, or the ground was. */
    refresh() {
      const made = new Map(), cells = new Map(), posts = new Map(), held = this.held && this.held.out;
      const cell = (x, z) => {
        const col = this.plan.chunkCol(x), row = this.plan.chunkRow(z), key = col + ',' + row;
        let c = cells.get(key);
        if (!c) { const at = this.plan.chunkCentre(col, row); cells.set(key, (c = { key, x: at[0], z: at[1], parts: [], sig: '', id: 0, drawn: false, solid: false })); }
        return c;
      };
      const part = (c, rec, e) => {
        let p = c.parts[c.parts.length - 1];
        if (!p || p.rec !== rec) { c.parts.push((p = { rec, pieces: [], solids: [] })); c.sig += rec.id + e.key; }
        return p;
      };
      for (const rec of this.plan.records('fences')) {
        if (!Array.isArray(rec.points) || rec.points.length < 2) continue;
        const e = this._entry(rec);
        made.set(rec, e);
        if (rec === held) continue;
        e.pieces.forEach((q, i) => {
          const c = cell(q.x, q.z), p = part(c, rec, e);
          if (q.station && this._shared(posts, q, rec)) { c.sig += '-' + i; return; } // where two fences meet there is one post
          p.pieces.push(q);
        });
        for (const s of e.solids) part(cell(s.x, s.z), rec, e).solids.push(s);
      }
      this.made = made;
      const again = [];
      for (const [key, was] of this.cells) {
        const c = cells.get(key);
        if (c && c.sig === was.sig) { c.id = was.id; c.drawn = was.drawn; c.solid = was.solid; continue; }
        if (c && was.drawn) again.push(c); // it is in sight: at once
        if (was.id) this.factories.world.destroy(was.id);
        if (was.solid) this.collision.remove('fences:' + key);
      }
      this.cells = cells;
      for (const c of again) this._draw(c);
      this._dirty = true;
    }

    /** Whether another fence has a post where the end `q` of `rec` is, or an end has been put on this post. */
    _shared(posts, q, rec) {
      const i = Math.round(q.x), j = Math.round(q.z);
      for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) {
        for (const o of posts.get(a + ',' + b) || []) {
          if (o.rec !== rec && o.rec.kind === rec.kind && (o.q.station.end || q.station.end) && Math.hypot(o.q.x - q.x, o.q.z - q.z) < SAME && Math.abs(o.q.station.y - q.station.y) < 0.3) return true;
        }
      }
      const key = i + ',' + j;
      if (posts.has(key)) posts.get(key).push({ q, rec }); else posts.set(key, [{ q, rec }]);
      return false;
    }

    /** The mesh of cell `c`. */
    _draw(c) {
      c.drawn = true;
      const mb = new Rome.massing.MeshBuilder();
      for (const p of c.parts) {
        if (!p.pieces.length) continue;
        mb.owner('fences', p.rec.id);
        for (const q of p.pieces) q.draw(mb);
      }
      if (!mb.count) return;
      const mesh = mb.build(this.render.propMaterial);
      mesh.userData.noFarShadow = mesh.userData.fences = true;
      c.id = this.factories.fenceField(mesh);
    }

    /** Makes cell `c` stop people, or no longer. */
    _stand(c, solid) {
      c.solid = solid;
      if (!solid) return this.collision.remove('fences:' + c.key);
      const list = c.parts.flatMap((p) => p.solids), out = new Float32Array(list.reduce((n, s) => n + s.tris.length, 0));
      let n = 0;
      for (const s of list) { out.set(s.tris, n); n += s.tris.length; }
      this.collision.add('fences:' + c.key, out);
    }

    update(cam) {
      const p = this._at;
      if (!this._dirty && p && Math.hypot(cam.x - p[0], cam.y - p[1], cam.z - p[2]) < settings.step) return;
      this._at = [cam.x, cam.y, cam.z];
      this._dirty = false;
      let left = settings.each;
      const far = settings.far * this.reach + this.plan.chunkSize / 2;
      for (const c of this.cells.values()) {
        const d = Math.hypot(c.x - cam.x, c.z - cam.z), solid = d < settings.solid + this.plan.chunkSize, first = c.parts[0].rec.points[0];
        const near = Math.hypot(d, cam.y - this.terrain.heightAt(first[0], first[1])) < far * (c.drawn ? 1.1 : 1);
        if (solid !== c.solid) this._stand(c, solid);
        if (near && !c.drawn) { if (left-- > 0) this._draw(c); else this._dirty = true; } // the rest in the next frames
        if (!near && c.drawn) { if (c.id) this.factories.world.destroy(c.id); c.id = 0; c.drawn = false; }
      }
    }

    // ---------------------------------------------------------------- for the builder

    /** The hand has `rec`, a fence of the plan or one that is not there yet; null: it lets go. `out`: the fence of the plan that it stands for. Called again whenever it has changed. */
    hold(rec, out) {
      const was = this.held;
      if (!rec) {
        if (!was) return;
        this.held = null;
        if (this._hand) this._hand.visible = false;
        return this.refresh();
      }
      const e = this._entry(rec);
      if (was && was.rec === rec && was.e.key === e.key) return;
      this.held = { rec, e, out: out || null };
      if ((was && was.out) !== this.held.out) this.refresh();
      const mb = new Rome.massing.MeshBuilder();
      for (const q of e.pieces) q.draw(mb);
      const mesh = this._hand || (this._hand = this._makeHand());
      mesh.visible = mb.count > 0;
      if (!mb.count) return;
      mesh.geometry.dispose();
      mesh.geometry = mb.build(this.render.propMaterial).geometry;
    }

    _makeHand() {
      const mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.render.propMaterial);
      mesh.frustumCulled = false;
      mesh.raycast = () => {}; // the pointer looks through it
      mesh.userData.noFarShadow = true;
      this.factories.fenceField(mesh);
      return mesh;
    }

    /** The shape (world/fencing.js) of `rec` as it was last drawn. */
    shapeOf(rec) { return (this.held && this.held.rec === rec ? this.held.e : this.made.get(rec) || this._entry(rec)).S; }

    /** The height of the foot of `rec` at (x, z), if that is on its line or within `reach` m of it, else null. */
    footAt(rec, x, z, reach) {
      const S = this.shapeOf(rec);
      let best = reach, y = null;
      for (const q of S.spans) {
        const a = S.stations[q.a], b = S.stations[q.b], t = Math.max(0, Math.min(q.l, (x - a.x) * q.dx + (z - a.z) * q.dz));
        const d = Math.hypot(a.x + q.dx * t - x, a.z + q.dz * t - z);
        if (d < best) { best = d; y = a.y + ((b.y - a.y) * t) / q.l; }
      }
      return y;
    }

    /**
     * The fence that the pointer's ray `{ o, d }` meets, taken as a closed wall, or that ground point `g` is within `reach` m of: { rec, x, z, y (its foot
     * there), d (m from the eye) }, or null. `but`: a fence that is passed over; `only`: the one that is looked at.
     */
    along(ray, g, reach, but, only) {
      let best = null;
      for (const rec of only ? [only] : this.plan.records('fences')) {
        if (rec === but || !Array.isArray(rec.points) || rec.points.length < 2) continue;
        const S = this.shapeOf(rec), { o, d } = ray;
        for (const q of S.spans) {
          const a = S.stations[q.a], b = S.stations[q.b], across = d[2] * q.dx - d[0] * q.dz;
          if (Math.abs(across) > 1e-6) {
            const far = ((a.z - o[2]) * q.dx - (a.x - o[0]) * q.dz) / across, x = o[0] + d[0] * far, z = o[2] + d[2] * far;
            const s = (x - a.x) * q.dx + (z - a.z) * q.dz, y = a.y + ((b.y - a.y) * s) / q.l, up = o[1] + d[1] * far - y;
            if (far > 0 && s >= 0 && s <= q.l && up > -0.1 && up < S.h + 0.1 && (!best || far < best.d)) best = { rec, x, z, y, d: far };
          }
          if (!g || Math.abs(a.x - g[0]) > q.l + reach || Math.abs(a.z - g[1]) > q.l + reach) continue;
          const s = Math.max(0, Math.min(q.l, (g[0] - a.x) * q.dx + (g[1] - a.z) * q.dz)), x = a.x + q.dx * s, z = a.z + q.dz * s;
          const y = a.y + ((b.y - a.y) * s) / q.l, far = Math.hypot(x - o[0], y - o[1], z - o[2]);
          if (Math.hypot(x - g[0], z - g[1]) < reach && (!best || far < best.d)) best = { rec, x, z, y, d: far };
        }
      }
      return best;
    }

    /**
     * Finds what each post of `rec` stands on and writes it down (`lifts`). From one post to the next the fence goes up as far as a
     * flight of steps does, and down to whatever there is. `was`: the record before the change; stretches that lie as they did keep
     * their heights. `hints`: [[x, z, y]], places where the height is known, from the pointer.
     */
    measure(rec, was, hints) {
      const L = Rome.fencing.layout(rec), P = L.stations, y = new Array(P.length).fill(null), T = this.terrain;
      const old = new Map(), given = (p) => { const h = (hints || []).find((q) => Math.hypot(q[0] - p.x, q[1] - p.z) < 0.05); return h ? h[2] : null; };
      let before = null;
      if (was) {
        before = Rome.fencing.shape(was, T);
        for (const s of before.stretches) old.set(s.key, s);
        for (const s of L.stretches) {
          const o = old.get(s.key);
          if (!o) continue;
          for (let k = s.from, n = o.from; ; k++, n++) {
            const end = k === (s.home ? P.length : s.to);
            if (y[end && s.home ? 0 : k] === null) y[end && s.home ? 0 : k] = before.stations[n < before.stations.length ? n : 0].y;
            if (end) break;
          }
        }
      }
      const find = (p, from) => T.heightAt(p.x, p.z) + this.props.liftAt(p.x, p.z, from, PAST);
      P.forEach((p, i) => {
        if (y[i] !== null) return;
        const known = given(p);
        if (known !== null) { y[i] = known; return; }
        const last = i ? P[i - 1] : null;
        if (last) y[i] = find(p, y[i - 1] + Math.max(CLIMB, STEEP * Math.hypot(p.x - last.x, p.z - last.z)));
        else {
          let near = null, best = 6;
          for (const o of before ? before.stations : []) { const d = Math.hypot(o.x - p.x, o.z - p.z); if (d < best) { best = d; near = o.y; } }
          y[i] = find(p, (near === null ? T.heightAt(p.x, p.z) : near) + CLIMB);
        }
      });
      const lifts = P.map((p, i) => { const l = Math.round((y[i] - T.heightAt(p.x, p.z)) * 100) / 100; return Math.abs(l) < FLAT ? 0 : l; });
      if (lifts.some(Boolean)) rec.lifts = lifts; else delete rec.lifts;
    }
  }

  Rome.FenceField = FenceField;
})(window.Rome);
