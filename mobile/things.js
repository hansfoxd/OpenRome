/**
 * What stands in the city as copies of a few shapes: the things set down by hand, the leaves of the doors and gates, what is at the
 * windows, and the people in the furnished rooms. The shapes come from data/props.js, once the city stands; the rest is the game's own files
 * (render/props.js, render/doors.js, render/livedin.js with their systems, world/bathers.js), which are told here that a shape is ready
 * instead of being built. The furniture itself is a tile of each building (tiles.js).
 *
 * `phone.game` is the page as the game's files know the game: they ask for its plan, its ground, its camera. tours.js uses it too.
 */
(function (Rome) {
  'use strict';

  const phone = Rome.phone;
  const $ = (id) => document.getElementById(id);
  const ROOMS = 0.5; // s between two looks at who is in the rooms

  // What the game's files below ask for and this page does without: who talks to whom in the rooms, and where the guards are quartered.
  Rome.bathtalk = { stop() {}, scan() {} };
  Rome.crowdgen.prepare = () => ({ guards: null });
  Rome.wardrobe.placeOf = () => 'ordinary';

  /** The height of the bare ground anywhere, as the game has it, also where nothing is loaded. */
  function groundOf(F, bin) {
    const n = F.cols * F.rows, h = new Int16Array(n);
    for (let i = 0, v = 0; i < n; i++) { const d = bin[F.at + i] | (bin[F.at + n + i] << 8); v = i % F.cols ? v + d : d; h[i] = v; }
    return (x, z) => {
      const u = Math.max(0, Math.min(F.cols - 1.001, (x - F.x) / F.cell)), v = Math.max(0, Math.min(F.rows - 1.001, (z - F.z) / F.cell)), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * F.cols + i;
      return ((h[k] * (1 - a) + h[k + 1] * a) * (1 - b) + (h[k + F.cols] * (1 - a) + h[k + F.cols + 1] * a) * b) / 100;
    };
  }

  /** The page as the game's files know the game. `page`: { scene, camera, renderer, head, bin, solids, me, life, copies (the material), shadows }. */
  phone.game = function (page) {
    const { scene, camera, renderer, head, me, life } = page, heightAt = groundOf(head.field, page.bin), S = head.chunk, B = head.bounds;
    const landmarks = head.records.map(([modelId, position, headingDeg], i) => ({ id: head.names[i + 1][4], name: head.names[i + 1][0], english: head.names[i + 1][1], modelId, position, headingDeg }));
    const byId = new Map(landmarks.map((r) => [r.id, r])), boxes = new Map();
    head.records.forEach(([model, , , b]) => { if (b) boxes.set(model, { x0: b[0], x1: b[1], z0: b[2], z1: b[3], top: b[4], r: b[5] }); });
    Rome.modelBox = (id) => boxes.get(id) || null;
    const kinds = { landmarks, props: [] };
    const plan = {
      chunkSize: S, bounds: B, records: (kind) => kinds[kind] || [], get: (kind, id) => (kind === 'landmarks' && byId.get(id)) || null, built: () => true, builtRecord: () => true,
      chunkCol: (x) => Math.floor((x - B.minX) / S), chunkRow: (z) => Math.floor((z - B.minZ) / S), chunkCentre: (c, r) => [B.minX + (c + 0.5) * S, B.minZ + (r + 0.5) * S],
    };
    // Copies and all else are drawn in groups of their own: the first cast a fine shadow (shaders.js), the others none.
    const things = new THREE.Group(), still = new THREE.Group(), shown = new Map();
    scene.add(things, still);
    page.shadows.things = things;
    let next = 1;
    const put = (group) => (object) => { group.add(object); object.updateMatrixWorld(true); shown.set(next, object); return next++; };
    const world = Object.assign(Object.create(me.world), { systems: [], destroy: (id) => { const o = shown.get(id); if (o) { o.parent.remove(o); if (o.dispose) o.dispose(); shown.delete(id); } } });
    const frame = { x: 0, y: 0, w: innerWidth, h: innerHeight }, v = new THREE.Vector3();
    addEventListener('resize', () => Object.assign(frame, { w: innerWidth, h: innerHeight }));
    const render = {
      camera, renderer, frame, post: null, viewers: [], propMaterial: page.copies, canopyShadow() {},
      get sunDirection() { return Rome.atmosphere.uniforms.uLightDir.value; },
      toScreen(x, y, z) {
        v.set(x, y, z).applyMatrix4(camera.matrixWorldInverse);
        if (v.z > -camera.near) return null;
        v.applyMatrix4(camera.projectionMatrix);
        return [((v.x + 1) / 2) * frame.w, ((1 - v.y) / 2) * frame.h];
      },
    };
    const game = {
      plan, kinds, terrain: { heightAt }, render, world, things, still, collision: page.solids, particles: life.particles, audio: life.audio, music: life.music, sky: Rome.sky,
      factories: { world, propField: put(things), doorField: put(things), livedInField: put(still), crowdField: (o) => put(still)(o.group), editOverlay: put(still) },
      input: { wasPressed: () => false },
    };
    Rome.game = game; // world/bathers.js asks it what is under a roof
    return game;
  };

  /** Shapes of the packed files as `Rome.propkit.template` gives them. */
  const shapes = new Map();
  phone.keepShapes = (list) => { for (const k of list) { const b = k.box; shapes.set(k.key, { geometry: phone.shape(k.mesh), hard: k.hard, box: { x0: b[0], x1: b[1], y0: b[2], y1: b[3], z0: b[4], z1: b[5] } }); } };
  Rome.propkit = { CHAIN: 0.6, template: (type, look, { dusk, drop }) => shapes.get([type, look || '', dusk ? 'dusk' : '', drop || ''].join(' ')) || null };

  phone.Things = class {
    constructor(game, page) {
      Object.assign(this, { game, page, ready: false, _wait: 0 });
      this.act = $('door');
      this.act.addEventListener('click', () => { if (this.doors) this.doors.use(); });
      game.things.userData.whole = (on) => this._whole(on);
    }

    /** Brings the shapes, and sets up what is made of them. It can be called again, also after it failed. */
    load() { return (this.loading = this.loading || this._load().catch((e) => { this.loading = null; throw e; })); }

    async _load() {
      const { game } = this, { head, kinds, leaves, things } = await phone.part('props', 'props');
      phone.keepShapes(kinds);
      const door = new Map(leaves.map((k) => [k.key, phone.shape(k.mesh)])), window = new Map(things.map((k) => [k.key, phone.shape(k.mesh)]));
      game.kinds.props = head.props.map((r, i) => Object.assign({ id: 'prop' + i }, r));
      this.props = game.props = new Rome.PropField(game.plan, game.terrain, game.render, game.collision, game.particles);
      this.props.factories = game.factories;

      class Doors extends Rome.DoorField {
        _shape(name) {
          let k = this.shapes.get(name);
          if (!k) this.shapes.set(name, (k = { geometry: door.get(name) || new THREE.BufferGeometry(), mesh: null, id: 0, cap: 0, near: [], put: [] }));
          return k;
        }
      }
      const own = new Map();
      for (const d of head.doors) { if (!own.has(d.rec)) own.set(d.rec, []); own.get(d.rec).push(d); }
      const field = new Doors(game.render, game.factories);
      this.doors = new Rome.systems.DoorSystem(game.plan, game.terrain, game.collision, game.input, field, game);
      this.doors._doorsOf = (rec) => own.get(rec.id) || [];

      class AtWindows extends Rome.LivedInField {
        _make(name) {
          const kind = Rome.livedin.KINDS[name], k = { geometry: window.get(name), sway: false, flat: !!kind.flat, mesh: null, id: 0, cap: 0, n: 0 };
          this.kinds.set(name, k);
          this._grow(k, 48);
        }
      }
      this.windows = new AtWindows(game.render, game.factories);

      for (const id in head.people) Rome.data.define('interior/' + id, { people: head.people[id] });
      const inhabited = game.plan.records('landmarks').filter((r) => head.people[r.modelId]);
      this.peopled = { records: () => inhabited };
      this.ready = true;
    }

    /** Whoever is in the rooms goes, when the people are switched off. */
    _empty() {
      const { crowd } = this.page.life;
      for (const h of Rome.bathers.houses.values()) for (const p of h.people) crowd.dropChunk(p.key);
      Rome.bathers.houses.clear();
    }

    /** For the maps of the shadows, which are kept while one turns round: all that is near, not only what is in view. */
    _whole(on) {
      if (!this.props) return;
      for (const k of this.props.kinds.values()) {
        if (!k.mesh) continue;
        k.mesh.count = on ? k.near.length : k.seen;
        k.mesh.visible = k.mesh.count > 0;
      }
    }

    /** Once a frame, when the camera stands. */
    update(dt) {
      if (!this.ready) return;
      const { game, page, doors } = this, { camera } = game.render, { life, me } = page, at = this.props._at;
      if (page.tiles.detail !== this._detail) { // less detail, and less far
        this._detail = page.tiles.detail;
        const k = Math.max(0.5, Math.min(1, this._detail));
        this.props.setQuality(k);
        this.windows.setQuality(k);
      }
      this.props.update(camera.position);
      if (this.props._at !== at) page.shadows.touch([camera.position.x - 90, 0, camera.position.z - 90], [camera.position.x + 90, 0, camera.position.z + 90]);
      for (const see of game.render.viewers) see(camera);
      const swung = doors._moved;
      doors.update(dt, me.world);
      if (doors._moved || swung) page.shadows.touch([me.t.x - 60, 0, me.t.z - 60], [me.t.x + 60, 0, me.t.z + 60]);
      const near = me.flying || game.touring ? null : doors.near, can = near && !near.blocked ? (near.open ? 'Shut' : 'Open') : '';
      if (can !== this._can) { this._can = can; this.act.hidden = !can; if (can) { this.act.lastChild.textContent = can; this.act.setAttribute('aria-label', can + ' the ' + near.d.noun + ' of ' + near.d.of); } }
      this.windows.update(dt, Rome.sky);
      this._wait -= dt;
      if (this._wait > 0) return;
      this._wait = ROOMS;
      if (life.on) Rome.bathers.scan(this.peopled, game.terrain, life.crowd, camera.position); else if (Rome.bathers.houses.size) this._empty();
    }
  };
})(window.Rome);
