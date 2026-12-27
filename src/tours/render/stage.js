/**
 * What a tour puts into the city while it runs: its props, the glow over a monument that is spoken of, and the names that hang over things.
 * Nothing here belongs to the city or is saved with it. Meshes go in through the same factories as the props set down in the builder and are
 * taken out again with `dispose`; a prop has the shape, the place and the fire that the PropField would give it.
 */
(function (Rome) {
  'use strict';
  const C = (Rome.tours = Rome.tours || {});
  const M = C.model;
  const GROW = 0.6; // s in which a prop comes and goes
  const FADE = 0.5; // s for a name and a glow
  const EARLY = 3; // s before its time that a prop is built, so that no frame waits for it
  const GLOW = 0.22; // how strong the light over a monument is
  const smooth = (u) => { const v = Math.min(1, Math.max(0, u)); return v * v * (3 - 2 * v); };

  class Stage {
    constructor(game, root) {
      this.game = game;
      this.root = root; // the element the names are written into
      this.props = new Map(); // item number -> { key, mesh, id, e, lit }
      this.glows = new Map(); // monument -> { mesh, id }
      this.tags = new Map(); // item number -> { el, b, text }
      this.games = new Map(); // kind and seed -> Games (render/games.js)
      this.ready = true; // false while games are being loaded
    }

    // ---------------------------------------------------------------- places

    /** The middle and the top of monument `id` as it stands now: { mid: [x, y, z], top: [x, y, z], r }, or null. */
    monument(id) {
      const rec = this.game.plan.get('landmarks', id);
      if (!rec || !Rome.schema.isPoint(rec.position)) return null;
      const box = Rome.modelBox(rec.modelId) || { x0: 0, x1: 0, z0: 0, z1: 0, top: 10, r: 5 };
      const h = ((rec.headingDeg || 0) * Math.PI) / 180, c = Math.cos(h), s = Math.sin(h), a = (box.x0 + box.x1) / 2, b = (box.z0 + box.z1) / 2;
      const x = rec.position[0] + a * c - b * s, z = rec.position[1] + a * s + b * c, y = this.game.terrain.heightAt(rec.position[0], rec.position[1]);
      return { name: rec.name || rec.title || rec.id, mid: [x, y + box.top * 0.45, z], top: [x, y + box.top, z], ground: y, r: box.r };
    }

    /** The point a camera point looks at, or null. `up` is metres over the foot of a monument. */
    aimOf(i) {
      if (i.at) return i.at;
      const m = i.on && this.monument(i.on);
      return m ? [m.mid[0], i.up === undefined ? m.mid[1] : m.ground + i.up, m.mid[2]] : null;
    }

    /** The point a name hangs over, or null. */
    tagOf(i) {
      if (i.at) return i.at;
      const m = i.on && this.monument(i.on);
      return m ? [m.top[0], i.up === undefined ? m.top[1] + 1 : m.ground + i.up, m.top[2]] : null;
    }

    // ---------------------------------------------------------------- each frame

    /** Shows what `tour` has at time `t`. `all`: also what is there at another time, for placing it in the editor (a set of item numbers). */
    update(tour, t, all) {
      const seen = new Set(), mouths = tour.items.filter((i) => i.track === 'mouths');
      for (const i of tour.items) {
        if (i.track !== 'props') continue;
        const now = t >= i.t && t <= i.t + i.d, wanted = now || (all && all.has(i.n));
        if (!wanted && !(t > i.t - EARLY && t < i.t)) continue;
        const p = this._prop(i);
        if (!p) continue;
        seen.add(i.n);
        const at = M.propAt(i, t), grown = i.enter === 'now' || !now ? 1 : Math.max(0.01, smooth(Math.min((t - i.t) / GROW, (i.t + i.d - t) / GROW + (i.t + i.d >= M.lengthOf(tour) - 0.1 ? 1 : 0))));
        this._place(p, i, at, grown, wanted);
        this._mouth(p, i, M.mouthAt(mouths, i, t));
      }
      for (const n of Array.from(this.props.keys())) if (!seen.has(n)) this._drop(n);
      const glow = new Map();
      for (const i of tour.items) {
        if (i.track !== 'glow' || !i.on || t < i.t || t > i.t + i.d) continue;
        glow.set(i.on, Math.max(glow.get(i.on) || 0, smooth(Math.min(t - i.t, i.t + i.d - t) / FADE)));
      }
      for (const [id, k] of glow) this._glow(id, k);
      for (const [id, g] of this.glows) if (!glow.has(id)) g.mesh.visible = false;
    }

    // ---------------------------------------------------------------- games

    /** Builds the games `tour` has, which takes a moment, and lets go of those it no longer has. `ready` says when they stand. */
    async prepare(tour) {
      const plan = this.game.plan, want = new Map(), key = (i) => i.show + ' ' + i.seed;
      for (const i of tour.items) if (i.track === 'games') want.set(key(i), i);
      for (const [k, g] of this.games) if (!want.has(k)) { this.games.delete(k); if (g) g.dispose(); }
      const missing = Array.from(want).filter(([k]) => !this.games.has(k));
      if (!missing.length) return;
      this.ready = false;
      for (const [k, i] of missing) {
        this.games.set(k, null); // on its way
        const kind = C.games.KINDS[i.show];
        try {
          await C.games.load(i.show);
          if (!this.games.has(k) || this.gone) continue; // changed meanwhile
          const rec = plan.get('landmarks', kind.record());
          if (!rec || !plan.builtRecord(rec)) continue;
          const g = new kind.make(this.game, i.seed);
          this.games.set(k, g);
          await g.ready; // its pictures, where it has any
        } catch (err) { console.error(err); } // the tour goes on without them
      }
      this.ready = !Array.from(this.games.keys()).some((k) => !want.has(k));
    }

    /** Puts the games to moment `t`. `dt`: seconds since the last picture, 0 while the tour stands. */
    play(tour, t, dt) {
      const on = new Map();
      for (const i of tour.items) if (i.track === 'games' && t >= i.t && t <= i.t + i.d) on.set(i.show + ' ' + i.seed, i);
      for (const [k, g] of this.games) {
        if (!g) continue;
        const i = on.get(k);
        if (i) g.show(i.from + t - i.t, dt, true); else g.hide();
      }
    }

    // ---------------------------------------------------------------- props

    /** The mesh of prop item `i`; made again when its kind has changed. */
    _prop(i) {
      const key = [i.type, i.look, i.burns, i.drop].join(' '), had = this.props.get(i.n);
      if (had && had.key === key) return had;
      if (had) this._drop(i.n);
      const field = this.game.props, rec = { type: i.type, look: i.look, burns: i.burns, drop: i.drop, position: i.position }, kind = Rome.propKinds.get(i.type) && field._kind(rec);
      if (!kind) return null;
      const mesh = new THREE.InstancedMesh(kind.shape.geometry, this.game.render.propMaterial, 1); // the material is one for instances
      mesh.frustumCulled = false;
      mesh.userData.noFarShadow = true;
      mesh.userData.recordAt = () => null; // no record of the city: the crosshair and the pointer look through it
      const p = { key, mesh, id: this.game.factories.propField(mesh), e: { rec, kind, m: new Float32Array(16) }, lit: '' };
      this.props.set(i.n, p);
      return p;
    }

    /** The mouth of a person, in a copy of the geometry that differs from it in the faces alone. The shader moves it. */
    _mouth(p, i, key) {
      if (key === (p.mouth || '') || !Rome.skins || !p.e.kind.about.person) return;
      const whole = p.e.kind.shape.geometry;
      if (!p.own) {
        p.own = new THREE.BufferGeometry();
        for (const name of Object.keys(whole.attributes)) p.own.setAttribute(name, name === 'aTex' ? whole.attributes.aTex.clone() : whole.attributes[name]);
        p.own.setIndex(whole.index);
        p.own.boundingSphere = whole.boundingSphere;
      }
      p.mouth = key;
      p.mesh.geometry = key ? p.own : whole;
      if (key) Rome.mouths.give(p.own, key, i.n);
    }

    _place(p, i, at, grown, shown) {
      const rec = p.e.rec, field = this.game.props;
      Object.assign(rec, { position: at.position, headingDeg: at.headingDeg, scale: (i.scale || 1) * grown, lift: i.lift || 0 });
      field._place(p.e);
      p.mesh.visible = shown;
      p.mesh.instanceMatrix.array.set(p.e.m);
      p.mesh.instanceMatrix.needsUpdate = true;
      const { fire, smoke } = p.e.kind.about;
      if (!fire && !smoke) return;
      const lit = shown && grown > 0.95 ? at.position.map((v) => v.toFixed(1)).join() + ' ' + rec.scale + ' ' + rec.lift : '';
      if (lit === p.lit) return;
      p.lit = lit;
      const out = [], k = rec.scale;
      if (lit && fire) { const [x, y, z] = field._flame(p.e); out.push({ t: 'lamp', x, y, z, s: fire[1] * k, prop: true, day: !p.e.kind.dusk }); }
      if (lit && smoke) out.push(Object.assign({ t: 'smoke', x: p.e.x, y: p.e.y + p.e.kind.shape.box.y1 * k, z: p.e.z }, Rome.emitters.PLUME[smoke]));
      if (out.length) this.game.particles.set('tour:' + i.n, out, true); else this.game.particles.remove('tour:' + i.n);
    }

    _drop(n) {
      const p = this.props.get(n);
      this.props.delete(n);
      if (p.lit) this.game.particles.remove('tour:' + n);
      this.game.factories.world.destroy(p.id);
    }

    // ---------------------------------------------------------------- the light over a monument

    _glow(id, k) {
      let g = this.glows.get(id);
      if (!g) {
        const mesh = this._shell(id);
        if (!mesh) return;
        this.glows.set(id, (g = { mesh, id: this.game.factories.editOverlay(mesh) }));
      }
      g.mesh.visible = k > 0.01;
      g.mesh.material.opacity = GLOW * k * (0.8 + 0.2 * Math.sin(performance.now() / 420));
    }

    /** The model of monument `id` once more, a little in front of itself, in one plain colour. */
    _shell(id) {
      const rec = this.game.plan.get('landmarks', id), model = rec && Rome.models.get(rec.modelId);
      if (!model || !model.L0 || rec.drape) return null;
      const parts = model.L0.filter((p) => !p.room), count = parts.reduce((n, p) => n + p.positions.length, 0), pos = new Float32Array(count), index = [];
      let at = 0;
      for (const p of parts) { const from = at / 3; pos.set(p.positions, at); at += p.positions.length; for (const v of p.indices) index.push(v + from); }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setIndex(index);
      const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: Rome.palette.roadHandleHot, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, fog: false }));
      const [x, z] = rec.position;
      mesh.position.set(x, this.game.terrain.heightAt(x, z), z);
      mesh.rotation.y = (-(rec.headingDeg || 0) * Math.PI) / 180;
      mesh.raycast = () => {};
      mesh.frustumCulled = false;
      Object.assign(mesh.userData, { overlay: true, noFarShadow: true, castShadow: false });
      return mesh;
    }

    // ---------------------------------------------------------------- names, after the camera has its place

    tags3d(tour, t, all) {
      const cam = this.game.render.camera, f = this.game.render.frame, used = new Set(), out = [];
      cam.updateMatrixWorld();
      for (const i of tour.items) {
        if (i.track !== 'names') continue;
        const inside = t >= i.t && t <= i.t + i.d, k = inside ? smooth(Math.min(t - i.t, i.t + i.d - t) / FADE) : 0, shown = Math.max(k, all && all.has(i.n) ? 0.6 : 0);
        const p = shown > 0.01 && this.tagOf(i), s = p && this.game.render.toScreen(p[0], p[1], p[2]);
        if (!s || s[0] < f.x - 40 || s[0] > f.x + f.w + 40 || s[1] < f.y - 40 || s[1] > f.y + f.h) continue;
        out.push({ i, s, shown, far: Math.hypot(p[0] - cam.position.x, p[1] - cam.position.y, p[2] - cam.position.z) });
      }
      out.sort((a, b) => a.far - b.far);
      const boxes = [];
      for (const { i, s, shown } of out) {
        let tag = this.tags.get(i.n);
        if (!tag) {
          const el = document.createElement('div'), b = document.createElement('b'), line = document.createElement('i');
          el.className = 'tour-name';
          el.append(b, line);
          this.root.append(el);
          this.tags.set(i.n, (tag = { el, b, line, text: null, w: 0 }));
        }
        used.add(i.n);
        const m = i.text ? null : i.on && this.monument(i.on), text = i.text || (m && m.name) || 'Name';
        if (tag.text !== text) { tag.b.textContent = tag.text = text; tag.el.hidden = false; tag.w = tag.b.offsetWidth; }
        const half = tag.w / 2, x = Math.max(f.x + half + 6, Math.min(f.x + f.w - half - 6, s[0])), h = 28;
        let y = Math.max(f.y + h + 8, s[1] - 26);
        for (let again = 0; again < 6; again++) { // over the names that are nearer
          const hit = boxes.find((q) => x - half < q[2] && x + half > q[0] && y - h < q[3] && y > q[1]);
          if (!hit) break;
          y = hit[1] - 4;
        }
        boxes.push([x - half, y - h, x + half, y]);
        tag.el.hidden = false;
        tag.el.style.opacity = shown.toFixed(2);
        tag.el.style.transform = 'translate(' + (x - half).toFixed(1) + 'px,' + (y - h).toFixed(1) + 'px)';
        tag.line.style.cssText = 'left:' + (s[0] - x + half).toFixed(1) + 'px;height:' + Math.max(0, s[1] - y).toFixed(1) + 'px';
      }
      for (const [n, tag] of this.tags) if (!used.has(n)) { tag.el.remove(); this.tags.delete(n); }
    }

    dispose() {
      this.gone = true;
      for (const g of this.games.values()) if (g) g.dispose();
      this.games.clear();
      for (const n of Array.from(this.props.keys())) this._drop(n);
      for (const g of this.glows.values()) { this.game.factories.world.destroy(g.id); g.mesh.material.dispose(); }
      this.glows.clear();
      for (const tag of this.tags.values()) tag.el.remove();
      this.tags.clear();
    }
  }

  C.Stage = Stage;
})(window.Rome);
