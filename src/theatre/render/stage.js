/**
 * The stage of the theatre mode: the dancer, the chorus and band, the curtain, the masks on their table, the instanced house, the
 * awning and the cameras, drawn into the main game's scene at the theatre itself, so the building is the city's own model
 * (lm-0032) and cannot differ from it. Everything is one THREE.Group handed to the game through `factories.crowdField` (one
 * Renderable); nothing here touches the scene directly. Places are in the model's frame (x along the stage, y away from the
 * seats, z up); Frame turns them into world metres, as world/seating.js does.
 */
(function (Rome) {
  'use strict';
  const C = (Rome.theatre = Rome.theatre || {});
  const P = Rome.palette, R = C.rules, S = R.stage;
  const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (p) => { p = clamp(p, 0, 1); return p * p * (3 - 2 * p); };
  const TO_HOUSE = -Math.PI / 2, UPSTAGE = Math.PI / 2;      // headings in the model's frame
  const EYE = 0.95;      // eye height of a seated spectator above the tread
  const CURTAIN = 8.4;   // m, est

  class Frame {
    constructor(rec, terrain) {
      this.X = rec.position[0]; this.Z = rec.position[1]; this.Y = rec.pad && rec.pad.level != null ? rec.pad.level : terrain.heightAt(this.X, this.Z);
      const h = ((rec.headingDeg || 0) * Math.PI) / 180; this.c = Math.cos(h); this.s = Math.sin(h);
    }
    toWorld(x, y, z, out) { out = out || {}; out.x = this.X + x * this.c + y * this.s; out.z = this.Z + x * this.s - y * this.c; out.y = this.Y + (z || 0); return out; }
    toLocal(wx, wz) { const dx = wx - this.X, dz = wz - this.Z; return { x: dx * this.c + dz * this.s, y: dx * this.s - dz * this.c }; }
    /** The Y rotation of a mesh facing +z so that it looks along the heading psi of the model's frame. */
    yaw(psi) { const cp = Math.cos(psi), sp = Math.sin(psi); return Math.atan2(cp * this.c + sp * this.s, cp * this.s - sp * this.c); }
  }

  /** Someone in the seats, facing +z, the tread at 0. White parts take the colour of the instance; `aAnim` lifts the arms. */
  function personGeometry(detailed) {
    const pos = [], nrm = [], col = [], anim = [], c = new THREE.Color();
    const box = (x, y, z, sx, sy, sz, colour, a) => {
      for (const [n, q] of [[[1, 0, 0], [[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1]]], [[-1, 0, 0], [[-1, -1, 1], [-1, 1, 1], [-1, 1, -1], [-1, -1, -1]]], [[0, 1, 0], [[-1, 1, -1], [-1, 1, 1], [1, 1, 1], [1, 1, -1]]],
        [[0, 0, 1], [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]], [[0, 0, -1], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]]]]) {
        c.set(colour).multiplyScalar(n[1] > 0 ? 1 : n[2] > 0 ? 0.86 : n[2] < 0 ? 0.66 : 0.76); // a baked light for small figures
        for (const k of [0, 1, 2, 0, 2, 3]) { pos.push(x + (q[k][0] * sx) / 2, y + (q[k][1] * sy) / 2, z + (q[k][2] * sz) / 2); nrm.push(...n); col.push(c.r, c.g, c.b); anim.push(...(a || [0, 0, 0])); }
      }
    };
    const white = 0xffffff, skin = P.skinMid; // white marks what takes the instance's colour (the back light is told apart in the shader)
    box(0, 0.1, 0.2, 0.36, 0.15, 0.48, white); box(0, 0.5, -0.05, 0.38, 0.62, 0.23, white);
    box(0, 0.93, 0, 0.18, 0.22, 0.2, skin); box(0, 1.05, -0.02, 0.2, 0.09, 0.22, P.hairBrown);
    if (detailed) { for (const s of [-0.1, 0.1]) box(s, -0.17, 0.42, 0.12, 0.42, 0.12, skin); box(0, 0.96, -0.11, 0.2, 0.2, 0.04, P.hairBrown); }
    for (const s of [-1, 1]) { box(s * 0.225, 0.62, 0.0, 0.1, 0.24, 0.13, white, [s, 0.72, 0]); box(s * 0.225, 0.42, 0.02, 0.075, 0.24, 0.085, skin, [s, 0.72, 0]); }
    if (detailed) box(-0.225, 0.2, 0.02, 0.03, 0.24, 0.2, P.woolWhite, [-2, 0.72, 0]); // a kerchief to wave
    const g = new THREE.BufferGeometry();
    for (const [name, list, k] of [['position', pos, 3], ['normal', nrm, 3], ['color', col, 3], ['aAnim', anim, 3]]) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(list), k));
    return g;
  }

  class Stage {
    constructor(game, rec) {
      this.game = game; this.rec = rec; this.frame = new Frame(rec, game.terrain); this.tmp = {};
      this.group = new THREE.Group(); this.group.userData.noFarShadow = true; // the awning must not count as a roof in render/openness.js
      this.renderer = game.render.renderer; this._lc = this.renderer ? this.renderer.localClippingEnabled : false;
      if (this.renderer) this.renderer.localClippingEnabled = true;
      this._fov = game.render.camera.fov;
      this.houseU = { uSec: { value: new Float32Array(C.HOUSE_SECTIONS) }, uTime: { value: 0 }, uClap: { value: 0 } };
      this.looks = new Map(); this.props = new Map(); this.view = 'house'; this.camX = 0;
      this._curtain(); this._awning(); this._people(); this._petals();
      this.entity = game.factories.crowdField({ group: this.group });
    }

    _place(o, x, y, z, psi) { this.frame.toWorld(x, y, z, this.tmp); o.position.set(this.tmp.x, this.tmp.y, this.tmp.z); if (psi != null) o.rotation.y = this.frame.yaw(psi); }
    _mesh(geo, mat, cast) { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.raycast = () => {}; m.userData.noFarShadow = true; m.castShadow = !!cast; m.receiveShadow = true; this.group.add(m); return m; }
    _plain() { return this._mat || (this._mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide })); }
    /** The model frame (x, y, z up) in the world, for geometry that is written in it. */
    _modelMatrix() { const f = this.frame; return new THREE.Matrix4().set(f.c, f.s, 0, f.X, 0, 0, 1, f.Y, f.s, -f.c, 0, f.Z, 0, 0, 0, 1); }

    // ---- the players -------------------------------------------------------------------------------------------------
    _figure(geo, x, y, psi) {
      const rig = new C.fig.Rig(), mesh = this._mesh(geo, C.fig.material(rig), true);
      mesh.customDepthMaterial = C.fig.shadowMaterial(rig);
      const f = { mesh, rig, x, y, psi, home: [x, y, psi], pose: {}, was: {}, stride: 0 };
      this._place(mesh, x, y, S.z, psi); return f;
    }
    _people() {
      const F = C.fig, one = (kind, i, x, y, turn) => Object.assign(this._figure(F.player(kind, i), x, y, TO_HOUSE + turn), { kind, i });
      this.others = [];
      for (let i = 0; i < 6; i++) this.others.push(one('singer', i, S.chorus - 1.9 + (i % 3) * 1.9, i < 3 ? 7.0 : 8.9, 0.35));
      [['piper', 14.2, 7.2], ['piper', 15.6, 7.0], ['lyre', 17.2, 7.2], ['drum', 14.9, 9.0], ['cymbals', 16.4, 9.1], ['clapper', 12.6, 7.6]].forEach(([k, x, y], i) => this.others.push(one(k, i + 1, x, y, -0.35)));
      this.others.push(one('helper', 3, S.masks + 1.3, 9.9, -0.6), one('helper', 7, S.masks - 1.35, 9.9, 0.6));
      this.herald = one('herald', 4, 0, 4.72, 0);
      this.dancer = this._figure(F.dancer('venus'), 0, 8.6, TO_HOUSE); this.dancer.look = 'venus'; this.looks.set('venus', this.dancer.mesh.geometry);
      this.table = this._mesh(F.prop('masks'), this._plain(), true); this._place(this.table, S.masks, 9.9, S.z, TO_HOUSE);
      this.tableMasks = [];
    }
    /** The masks of a story on the table; the props of all its scenes are made now, so that no scene starts with a pause. */
    setStory(story) {
      for (const m of this.tableMasks) { this.group.remove(m.mesh); m.mesh.geometry.dispose(); }
      const roles = Object.keys(story.roles);
      this.tableMasks = roles.map((role, i) => {
        const mesh = this._mesh(C.fig.maskOf(story.roles[role].look), this._plain(), true);
        this._place(mesh, S.masks + (i - (roles.length - 1) / 2) * 0.42, 9.9, S.z + 0.62, TO_HOUSE); return { mesh, role };
      });
      for (const role of roles) { const look = story.roles[role].look; if (!this.looks.has(look)) this.looks.set(look, C.fig.dancer(look)); }
      for (const sc of story.scenes) for (const k of sc.props) if (!this.props.has(k)) { const m = this._mesh(C.fig.prop(k), this._plain(), true); m.visible = false; this.props.set(k, m); }
      this.story = story; this.wear(story.scenes[0].role);
      Object.assign(this.dancer, { x: 0, y: 8.6, psi: TO_HOUSE }); Object.assign(this.herald, { x: 0, y: 4.72, psi: TO_HOUSE });
    }
    wear(role) {
      this.role = role; this.style = this.story.roles[role].style; this.dancer.mesh.geometry = this.looks.get(this.story.roles[role].look);
      for (const m of this.tableMasks) m.mesh.visible = m.role !== role;
    }
    setProps(list) {
      const at = { couch: [-4.6, 9.3, TO_HOUSE], anvil: [2.9, 8.4, TO_HOUSE], altar: [-4.4, 9.2, TO_HOUSE], spear: [-2.2, 9.2, TO_HOUSE + 0.5], net: [-4.6, 9.2, TO_HOUSE] };
      for (const [k, m] of this.props) { m.visible = list.includes(k); if (m.visible) this._place(m, at[k][0], at[k][1], S.z, at[k][2]); }
    }

    /** Walks a figure towards a place at `v` m/s and turns it to `psi` when there; its stride drives the legs. True on arrival. */
    _walk(f, x, y, v, dt, psi) {
      const dx = x - f.x, dy = y - f.y, d = Math.hypot(dx, dy), k = Math.min(d, v * dt);
      let want = psi;
      if (d > 0.05) { f.x += (dx / d) * k; f.y += (dy / d) * k; f.stride += k * 4.2; f.pace = Math.min(1, (f.pace || 0) + dt * 5); if (d > 0.4) want = Math.atan2(dy, dx); } else f.pace = Math.max(0, (f.pace || 0) - dt * 5);
      if (want != null) { const a = Math.atan2(Math.sin(want - f.psi), Math.cos(want - f.psi)); f.psi += a * Math.min(1, dt * 7); }
      return d <= 0.05;
    }
    /** Hands the pose to the rig, softened over time, with the legs of the walk on top. */
    _show(f, pose, dt, quick) {
      C.fig.mix(f.was, pose, 1 - Math.exp(-dt * (quick || 12)), f.was);
      const p = Object.assign({}, f.was), w = (f.pace || 0) * 0.5;
      if (w > 0.01) {
        const s = Math.sin(f.stride), add = (n, v) => { const q = p[n]; p[n] = [q[0] + v, q[1], q[2]]; };
        add('thighR', s * w); add('thighL', -s * w); add('shinR', Math.max(0, Math.cos(f.stride)) * w); add('shinL', Math.max(0, -Math.cos(f.stride)) * w); add('armR', -s * w * 0.6); add('armL', s * w * 0.6);
      }
      if (f.spin) { const r = p.root || [0, 0, 0]; p.root = [r[0], r[1] + f.spin, r[2]]; }
      f.rig.set(p); this._place(f.mesh, f.x, f.y, S.z, f.psi);
    }

    /** One frame of everything on the stage. */
    act(show, dt, time) {
      const part = show.part, k = part.kind, t = show.t, beat = show.beat, fig = C.fig, d = this.dancer, h = this.herald;
      if (this._part !== part) { this._part = part; this.changed = false; this.tx = 0; this.lastPose = null; this.setProps(part.scene ? part.scene.props : []); if (k === 'dance' || k === 'caption') { if (this.role !== part.scene.role) this.wear(part.scene.role); } }
      // the curtain sinks into its slot
      this.curtainAt = k === 'herald' ? 1 : k === 'curtain' ? 1 - ease((t - 1.2) / 4) : 0;
      this.curtain.visible = this.curtainAt > 0.002; this.curtain.position.y = this.curtainY - (1 - this.curtainAt) * CURTAIN;

      // the herald, who becomes the announcer at the side
      let pose = fig.POSES.rest;
      if (k === 'herald') pose = t > 1 && t < 8 ? { armR: [-0.4, 0, -0.3], foreR: [-0.5, 0, 0], armL: [-0.5, 0, 1.9 + 0.15 * Math.sin(t * 2)], foreL: [-0.4, 0, 0.2], head: [-0.15, 0.25 * Math.sin(t * 0.9), 0] } : pose;
      if (k !== 'herald') this._walk(h, -11.2, 6.1, 2.2, dt, TO_HOUSE + 0.3);
      if (k === 'caption' && t < 5) pose = { armR: [-0.35, 0, -0.3], foreR: [-0.5, 0, 0], armL: [-1.1, 0, 0.75], foreL: [-0.5, 0, 0], head: [-0.05, 0.3, 0] };
      this._show(h, pose, dt, 6);

      this._others(show, dt, time);
      this._dancer(show, dt, time);

      // the net sinks over the couch near the end of its scene
      const net = this.props.get('net');
      if (net && net.visible) { const q = k === 'dance' ? ease((beat / part.score.beats - 0.45) * 5) : 0; this._place(net, -4.6, 9.2, S.z + lerp(9, -0.35, q), null); net.visible = !!part.scene && part.scene.props.includes('net'); }
      this._throw(k === 'bow' ? t : -1, dt);
    }

    _others(show, dt, time) {
      const k = show.part.kind, beat = show.beat == null ? time * 1.4 : show.beat, playing = k === 'dance', near = show.beat == null ? 0 : 1, hit = Math.max(0, 1 - (beat - Math.floor(beat)) * 3.5);
      for (const f of this.others) {
        const sway = Math.sin(beat * Math.PI * 0.5 + f.i * 0.5) * 0.05 * near; let p;
        switch (f.kind) {
          case 'singer': { const o = playing ? 1 : 0; p = { armR: [-0.35 - 0.5 * o, 0, -0.3 - 0.35 * o], foreR: [-0.9, 0, 0], armL: [-0.35 - 0.5 * o, 0, 0.3 + 0.35 * o], foreL: [-0.9, 0, 0], head: [-0.12 * o, 0, sway], root: [0, 0, sway] }; break; }
          case 'piper': p = playing ? { armR: [-0.95, 0, -0.12], foreR: [-1.0, 0, 0.32], armL: [-0.95, 0, 0.12], foreL: [-1.0, 0, -0.32], head: [0.05, 0, sway], chest: [0.04 * Math.sin(beat * Math.PI), 0, 0], root: [0, 0, sway] } : { armR: [-0.6, 0, -0.2], foreR: [-0.6, 0, 0], armL: [-0.6, 0, 0.2], foreL: [-0.6, 0, 0] }; break;
          case 'lyre': p = { armL: [-0.7, 0, 0.35], foreL: [-1.0, 0, 0], armR: [-0.75, 0, 0.12], foreR: [-1.15 + (playing ? 0.3 * Math.sin(beat * Math.PI * 2) : 0), 0, 0.5], head: [0.15, -0.2, sway], root: [0, 0, sway] }; break;
          case 'drum': p = { armL: [-0.75, 0, 0.3], foreL: [-1.1, 0, 0], armR: [-0.9, 0, 0.1], foreR: [-1.1 + (playing ? 0.55 * (1 - hit) - 0.25 : 0), 0, 0.5], root: [0, 0, sway] }; break;
          case 'cymbals': { const c = playing ? Math.max(0, 1 - Math.abs((((beat - 3) % 4) + 4) % 4) * 3) : 0; p = { armL: [-1.0, 0, 0.45 - 0.4 * c], foreL: [-0.6, 0, 0], armR: [-1.0, 0, -0.45 + 0.4 * c], foreR: [-0.6, 0, 0], root: [0, 0, sway] }; break; }
          case 'clapper': p = { armL: [-0.3, 0, 0.5], foreL: [-1.0, 0, -0.5], armR: [-0.3, 0, -0.5], foreR: [-1.0, 0, 0.5], thighR: [playing ? -0.3 * (1 - hit) : 0, 0, 0], shinR: [playing ? 0.12 * (1 - hit) : 0, 0, 0], head: [0.1 * hit, 0, 0] }; break;
          default: p = k === 'change' ? { armR: [-1.2, 0, -0.1], foreR: [-0.5, 0, 0], armL: [-1.2, 0, 0.1], foreL: [-0.5, 0, 0] } : { armR: [-0.2, 0, -0.12], armL: [-0.2, 0, 0.12] };
        }
        this._show(f, p, dt, 16);
      }
    }

    _dancer(show, dt, time) {
      const k = show.part.kind, t = show.t, d = this.dancer, F = C.fig, st = this.style, rest = F.POSES.rest;
      d.mesh.visible = k !== 'herald'; d.spin = 0;
      if (k === 'dance') {
        const beat = show.beat, p = show.pose, since = beat - p.at, flip = this.view === 'stage';
        const key = p.key === 'left' || p.key === 'right' ? ((p.key === 'left') === flip ? 'left' : 'right') : p.key;
        if (p !== this.lastPose) { // a new pose: a step that way on the stage, back towards the middle when far out
          this.lastPose = p; const s = key === 'left' ? 1 : key === 'right' ? -1 : 0;
          this.tx = clamp(this.tx * 0.9 + s * 1.5, -S.dancer.x + 2, S.dancer.x - 2); this.ty = S.dancer.y + (p.key === 'down' ? -0.7 : p.key === 'up' ? 0.5 : 0);
        }
        d.x += (this.tx - d.x) * (1 - Math.exp(-dt * 4)); d.y += ((this.ty || S.dancer.y) - d.y) * (1 - Math.exp(-dt * 3)); d.pace = 0;
        d.psi += Math.atan2(Math.sin(TO_HOUSE - d.psi), Math.cos(TO_HOUSE - d.psi)) * Math.min(1, dt * 7);
        const hold = p.len || 0.55, on = since < 0.001 ? 1 : since < hold ? 1 : 1 - ease((since - hold) / 0.9);
        const target = F.mix(rest, F.POSES[key] || rest, (key === 'rest' ? 0 : on) * Math.min(1.12, st.amp), {});
        const g = p.len && since < p.len ? 0 : 1, w = beat * Math.PI; // a held pose is a statue: nothing sways
        target.root[2] += Math.sin(w) * 0.045 * st.sway * g; target.chest[2] -= Math.sin(w) * 0.05 * st.sway * g; target.chest[0] += 0.05 * (st.lean - 1) + 0.02 * Math.sin(w * 2) * g; target.root[1] += Math.sin(w * 0.5) * 0.12 * st.sway * g;
        target.skirt[2] = -Math.sin(w - 0.7) * 0.08 * st.sway * g; target.cloak[0] = 0.12 + 0.1 * on; target.y += 0.03 * Math.abs(Math.sin(w)) * g + (st.limp ? 0.05 * st.limp * Math.max(0, Math.sin(w)) * g : 0);
        if (key === 'turn') { d.spin = Math.PI * 2 * ease(since / 1.1) * (since < 1.1 ? 1 : 0); target.cloak[0] = 0.9 * on; target.skirt[0] = 0; }
        this._show(d, target, dt, 15); return;
      }
      if (k === 'change') {
        const away = t < 3.2;
        if (away) this._walk(d, S.masks, 8.85, 4.6, dt, UPSTAGE); else this._walk(d, 0, S.dancer.y, 4.2, dt, TO_HOUSE);
        const facing = t > 1.5 && t < 3.0;
        if (t > 2.3 && !this.changed) { this.changed = true; this.wear(show.part.scene.role); }
        this._show(d, facing ? F.POSES.mask : F.POSES.back, dt, 9); return;
      }
      if (k === 'bow') {
        this._walk(d, 0, 5.9, 1.6, dt, TO_HOUSE); const c = t % 5.4;
        this._show(d, t < 1.5 ? rest : c < 2.2 ? F.POSES.bow : c < 4.2 ? F.POSES.kiss : F.POSES.up, dt, 5); return;
      }
      if (k === 'hissed') { this._walk(d, 24, 9.6, 1.7, dt, 0); this._show(d, { head: [0.5, 0, 0], chest: [0.3, 0, 0], armR: [0.1, 0, -0.1], armL: [0.1, 0, 0.1] }, dt, 5); return; }
      this._walk(d, 0, S.dancer.y, 1.6, dt, TO_HOUSE);
      this._show(d, F.mix(rest, F.POSES.kiss, k === 'caption' && t > 3.4 ? 0.35 : 0, {}), dt, 6);
    }

    /** Flowers for the dancer. */
    _petals() {
      const g = new THREE.BoxGeometry(0.09, 0.025, 0.09), n = 160; this.petals = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({}), n);
      const c = new THREE.Color(), rng = new C.Rng(3); this.petals.frustumCulled = false; this.petals.raycast = () => {}; this.petals.userData.noFarShadow = true; this.petals.visible = false;
      this.falls = []; for (let i = 0; i < n; i++) { this.petals.setColorAt(i, c.set([P.woolRose, P.woolRed, P.woolWhite, P.woolYellow][i % 4])); this.falls.push([rng.range(-4, 4), rng.range(4.6, 9.4), rng.range(0, 7), rng.range(0, 6.28)]); }
      this.group.add(this.petals); this._m4 = new THREE.Matrix4(); this._eu = new THREE.Euler();
    }
    _throw(t) {
      const on = t > 1.5 && this.favour > 40; this.petals.visible = on; if (!on) return;
      this.falls.forEach(([x, y, at, a], i) => {
        const s = t - 1.5 - at, u = clamp(s / 1.6, 0, 1), y0 = -24; // thrown from the orchestra and the first rows
        this.frame.toWorld(x * lerp(2.4, 1, u), lerp(y0, y, u), s <= 0 ? -5 : S.z + 0.03 + lerp(2.4, 0, u) + 7 * 4 * u * (1 - u) * 0.4, this.tmp);
        this._m4.makeRotationFromEuler(this._eu.set(u < 1 ? s * 6 : 0, a + (u < 1 ? s * 4 : 0), 0)); this._m4.setPosition(this.tmp.x, this.tmp.y, this.tmp.z); this.petals.setMatrixAt(i, this._m4);
      });
      this.petals.instanceMatrix.needsUpdate = true;
    }

    // ---- the curtain and the awning ------------------------------------------------------------------------------------
    /** The aulaeum: purple, with woven figures that seem to lift it (Virgil, Georgics III 25, has Britons on one). It hangs from its slot upwards and sinks to open. */
    _curtain() {
      const g = new C.fig.Geo(), cell = 0.42, nx = Math.round((2 * S.half - 1.6) / cell), nz = Math.round(CURTAIN / cell), x0 = (-nx * cell) / 2;
      const MAN = ['X...X', 'X.X.X', 'X.X.X', '.XXX.', '..X..', '.XXX.', '.XXX.', '.X.X.', 'XX.XX'].reverse(), per = 9;
      const fold = (i) => 0.13 * Math.sin(i * 0.9) + 0.05 * Math.sin(i * 2.3);
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
        const u = ((i % per) + per) % per - 2, row = MAN[j - 5], man = row && u >= 0 && u < 5 && row[u] === 'X';
        const edge = j === 0 || j === nz - 1 || j === 3 || j === nz - 4, dots = (j === 1 || j === nz - 2) && i % 3 === 0;
        const colour = man ? P.woolOchre : edge || dots ? P.bronze_gilt : j < 3 || j > nz - 4 ? P.woolRed : P.woolPurple;
        const a = x0 + i * cell, z = j * cell, A = [a, S.slot + fold(i), z], B = [a + cell, S.slot + fold(i + 1), z], D = [a + cell, S.slot + fold(i + 1), z + cell], E = [a, S.slot + fold(i), z + cell];
        g.quad(A, B, D, E, colour, 0);
      }
      const geo = g.geometry(); geo.applyMatrix4(this._modelMatrix());
      const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); mat.clippingPlanes = [new THREE.Plane(new THREE.Vector3(0, 1, 0), -(this.frame.Y + S.z))];
      this.curtain = this._mesh(geo, mat, false); this.curtainY = S.z; this.curtain.position.y = this.curtainY; this.curtainAt = 1;
    }

    /** The awning over the seats, from the masts on the outer wall to a rope that hangs in half a ring (est, after the arena's). */
    _awning() {
      const V = R.awning, pos = [], nrm = [], col = [], n = V.bays, up = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
      const vert = (p, m, c, k) => { pos.push(p.x, p.y, p.z); nrm.push(m.x, m.y, m.z); col.push(c.r * k, c.g * k, c.b * k); };
      const tri = (a, b, c, colour) => { // both faces carry the normal of the upper one: the sun comes through the cloth
        up.crossVectors(e1.subVectors(b, a), e2.subVectors(c, a)).normalize(); if (up.z < 0) { up.negate(); const t = b; b = c; c = t; }
        for (const p of [a, b, c]) vert(p, up, colour, 1); for (const p of [a, c, b]) vert(p, up, colour, 0.72);
      };
      const cable = (i, t) => { const a = Math.PI * (1 + i / n), r = lerp(V.mast, V.ring, t); return new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, lerp(V.top, V.low, t) - 1.3 * 4 * t * (1 - t)); };
      const cloths = [P.woolUndyed, P.woolWhite, P.woolUndyed, P.woolYellow].map((c) => new THREE.Color(c)), hemp = new THREE.Color(P.woolBrown);
      const free = (i) => i < 19 || i > 25; // the temple stands higher than the cloth
      for (let i = 0; i < n; i++) if (free(i)) for (let a = 0; a < 5; a++) for (let b = 0; b < 3; b++) {
        const at = (k, m) => { const u = 0.03 + (k / 5) * 0.95, v = m / 3, p = cable(i, u), q = cable(i + 1, u), w = p.distanceTo(q); p.lerp(q, 0.03 + 0.94 * v); p.z -= 0.1 + w * 0.12 * 4 * v * (1 - v); return p; };
        const q = [at(a, b), at(a + 1, b), at(a + 1, b + 1), at(a, b + 1)]; tri(q[0], q[1], q[2], cloths[i % 4]); tri(q[0], q[2], q[3], cloths[i % 4]);
      }
      const rope = (p, q, r) => { // a flat cross of two ribbons is enough from below
        for (const d of [new THREE.Vector3(0, 0, r), new THREE.Vector3(r, r, 0)]) { const a = p.clone().add(d), b = q.clone().add(d), c = q.clone().sub(d), e = p.clone().sub(d); for (const f of [[a, b, c], [a, c, e], [a, c, b], [a, e, c]]) for (const v of f) vert(v, { x: 0, y: 0, z: 1 }, hemp, 1); }
      };
      for (let i = 0; i <= n; i++) if (free(i) || i === 19) for (let k = 0; k < 4; k++) rope(cable(i, k / 4), cable(i, (k + 1) / 4), 0.05);
      for (let i = 0; i < n; i++) rope(cable(i, 1), cable(i + 1, 1), 0.09);
      for (const k of [-1, 1]) rope(new THREE.Vector3(k * V.ring, 0, V.low), new THREE.Vector3(k * 35, 3.6, 31.6), 0.09); // tied back to the roof of the stage
      const g = new THREE.BufferGeometry(); for (const [name, list] of [['position', pos], ['normal', nrm], ['color', col]]) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(list), 3));
      g.applyMatrix4(this._modelMatrix());
      this.awning = this._mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true }), true); this.game.render.canopyShadow(this.awning, true);
    }
    setAwning(on) { this.awning.visible = !!on; this.game.render.canopyShadow(this.awning, !!on); }

    // ---- the house -----------------------------------------------------------------------------------------------------
    /** Spectators on the seat rows (Rome.seating.rows), thickest near `seat`, which is left empty: togas low down, tunics above, women and the poor at the top. */
    buildHouse(seed, seat) {
      if (this.house) for (const m of this.house) { this.group.remove(m); m.geometry.dispose(); }
      const rows = Rome.seating.rows(this.rec, this.game.terrain), rng = new C.Rng(seed), cap = 7500, me = seat ? this.seatPoint(seat) : null;
      const full = { proedria: 0.9, ima: 0.9, media: 0.82, summa: 0.7 }, near = (x, z) => (me && Math.hypot(x - me.x, z - me.z) < 26 ? 1.7 : 1);
      let total = 0; for (const r of rows) total += r.seats * (full[r.tier] || 0.8) * near((r.a[0] + r.b[0]) / 2, (r.a[2] + r.b[2]) / 2);
      const share = Math.min(1, cap / Math.max(1, total)), base = [], detail = [];
      for (const r of rows) for (let i = 0; i < r.seats; i++) {
        const k = (i + 0.5) / r.seats, x = lerp(r.a[0], r.b[0], k), y = lerp(r.a[1], r.b[1], k), z = lerp(r.a[2], r.b[2], k);
        if (rng.next() > Math.min(0.95, (full[r.tier] || 0.8) * share * near(x, z)) || base.length + detail.length >= cap) continue;
        const d = me ? Math.hypot(x - me.x, z - me.z) : 1e9; if (d < 1.3 && Math.abs(y - me.y + EYE) < 1.5) continue;
        (d < 24 ? detail : base).push([x, y + 0.05, z, Math.atan2(r.face[0], r.face[1]), r.tier]);
      }
      const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }); mat.customProgramCacheKey = () => 'rome-theatre-house';
      mat.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, this.houseU);
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', `#include <common>\nattribute vec3 aAnim; attribute vec3 aVar; uniform float uSec[${C.HOUSE_SECTIONS}]; uniform float uTime; uniform float uClap;`)
          .replace('#include <color_vertex>', '#include <color_vertex>\n vColor.rgb = color.rgb; if (abs(color.r - color.g) < 0.004 && abs(color.g - color.b) < 0.004 && color.r > 0.3) vColor.rgb = color.rgb * instanceColor.rgb;')
          .replace('#include <fog_vertex>', '#ifdef USE_FOG\n vFogWorld = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;\n#endif')
          .replace('#include <begin_vertex>', `vec3 transformed = vec3(position);
            float mood = uSec[int(aVar.z + 0.5)] * (0.55 + 0.75 * aVar.x), stand = smoothstep(0.62, 0.8, mood);
            if (abs(aAnim.x) > 0.5) {
              float clap = smoothstep(0.16, 0.3, mood), wave = smoothstep(0.5, 0.7, mood) * step(0.45, aVar.x);
              float side = sign(aAnim.x), beat = abs(sin(uTime * (8.0 + 3.0 * aVar.x) + aVar.y));
              if (abs(aAnim.x) > 1.5) transformed.xyz = mix(vec3(-0.225, 0.4, 0.02), transformed.xyz, wave);
              float lift = -0.25 - 1.05 * clap - wave * (1.35 + 0.35 * sin(uTime * 6.0 + aVar.y)), swing = clap * (1.0 - wave) * (0.12 + 0.3 * beat);
              float rc = cos(lift), rs = sin(lift), dy = transformed.y - aAnim.y, dz = transformed.z - aAnim.z;
              transformed.y = aAnim.y + dy * rc - dz * rs; transformed.z = aAnim.z + dy * rs + dz * rc;
              transformed.x -= side * (0.3 - swing) * clap * (1.0 - wave) * smoothstep(0.05, 0.4, transformed.z - aAnim.z);
            }
            transformed.y += stand * step(0.3, aVar.x) * (0.38 + 0.05 * max(0.0, sin(uTime * 7.0 + aVar.y)));
            transformed.x += 0.03 * sin(uTime * 0.7 + aVar.y) * transformed.y;`);
      };
      const tunics = ['tunicUndyed', 'tunicUndyed', 'tunicWhite', 'tunicBrown', 'tunicOchre', 'tunicMadder', 'tunicBlue', 'tunicGreen', 'tunicGrey', 'tunicPurple'], women = ['tunicWhite', 'tunicMadder', 'tunicOchre', 'tunicGreen', 'tunicBlue', 'tunicPurple', 'tunicUndyed'], c = new THREE.Color();
      const make = (geo, spots) => {
        const n = spots.length; if (!n) { geo.dispose(); return null; }
        const mesh = new THREE.InstancedMesh(geo, mat, n), a = mesh.instanceMatrix.array, v = new Float32Array(n * 3);
        mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = true; mesh.raycast = () => {}; mesh.userData.noFarShadow = true;
        spots.forEach(([x, y, z, yaw, tier], i) => {
          const l = this.frame.toLocal(x, z), u = rng.next(), cs = Math.cos(yaw), sn = Math.sin(yaw);
          const key = tier === 'proedria' || tier === 'ima' ? (u < 0.88 ? 'tunicWhite' : 'tunicUndyed') : tier === 'media' ? (u < 0.5 ? 'tunicWhite' : rng.pick(tunics)) : rng.pick(u < 0.5 ? women : tunics);
          mesh.setColorAt(i, c.set(P[key]).multiplyScalar(0.84 + rng.next() * 0.28));
          v.set([rng.next(), rng.next() * 6.28, C.HouseMood.sectionOf(l.x, l.y)], i * 3);
          a.set([cs, 0, -sn, 0, 0, 1, 0, 0, sn, 0, cs, 0, x, y, z, 1], i * 16);
        });
        geo.setAttribute('aVar', new THREE.InstancedBufferAttribute(v, 3)); this.group.add(mesh); return mesh;
      };
      this.house = [make(personGeometry(false), base), make(personGeometry(true), detail)].filter(Boolean);
      return base.length + detail.length;
    }
    setMood(sec, time) { this.houseU.uSec.value.set(sec); this.houseU.uTime.value = time; }

    /** A seat of a tier: { row, t, flip, len }, a little to one side of the axis, where the view is best and the stair is not. */
    findSeat(tier, side) {
      const rows = Rome.seating.rows(this.rec, this.game.terrain).filter((r) => r.tier === tier), f = this.frame, mid = rows.length ? rows.map((r) => r.row).sort((a, b) => a - b)[Math.floor(rows.length / 2)] : 0;
      let best = null, bs = 1e9;
      for (const r of rows) { const m = f.toLocal((r.a[0] + r.b[0]) / 2, (r.a[2] + r.b[2]) / 2), a = Math.atan2(m.x, -m.y), sc = Math.abs(a - side) * 30 + Math.abs(r.row - mid) * 2; if (sc < bs) { bs = sc; best = r; } }
      return best && this.seatAt(best, 0.5);
    }
    seatAt(row, t) { const f = this.frame, a = f.toLocal(row.a[0], row.a[2]), b = f.toLocal(row.b[0], row.b[2]); return { row, t, flip: b.x < a.x, len: Math.hypot(row.b[0] - row.a[0], row.b[2] - row.a[2]) }; }
    seatPoint(s) { const r = s.row, t = s.t; return { x: lerp(r.a[0], r.b[0], t), y: lerp(r.a[1], r.b[1], t) + EYE, z: lerp(r.a[2], r.b[2], t) }; }

    // ---- cameras ---------------------------------------------------------------------------------------------------------
    _look(from, to, fov, k) {
      const cam = this.game.render.camera; cam.position.set(from.x, from.y, from.z); cam.lookAt(to.x, to.y, to.z);
      const f = k == null ? fov : cam.fov + (fov - cam.fov) * k; if (Math.abs(cam.fov - f) > 0.02) { cam.fov = f; cam.updateProjectionMatrix(); }
    }
    /** What a spectator watches: the dancer, or whoever speaks. */
    target() { const f = this._part && (this._part.kind === 'herald') ? this.herald : this.dancer; return this.frame.toWorld(f.x, f.y, S.z + 1.1, {}); }
    /** v = { seat, yaw, pitch, follow, zoom }, yaw a world angle from +z towards +x. */
    spectate(dt, v) {
      const p = this.seatPoint(v.seat);
      if (v.follow) { const t = this.target(), dx = t.x - p.x, dz = t.z - p.z, h = Math.hypot(dx, dz), k = 1 - Math.exp(-dt * 3.5); v.yaw += Math.atan2(Math.sin(Math.atan2(dx, dz) - v.yaw), Math.cos(Math.atan2(dx, dz) - v.yaw)) * k; v.pitch += (Math.atan2(t.y + (v.zoom ? 0 : 2.6) - p.y, h) - v.pitch) * k; }
      v.pitch = clamp(v.pitch, -1.2, 1.2); const cp = Math.cos(v.pitch), o = this.frame.toWorld(0, S.dancer.y, S.z, {}), far = Math.hypot(o.x - p.x, o.z - p.z), wide = (m) => (Math.atan(m / far) * 360) / Math.PI; // so much of the stage, from any seat
      this._look(p, { x: p.x + Math.sin(v.yaw) * cp * 10, y: p.y + Math.sin(v.pitch) * 10, z: p.z + Math.cos(v.yaw) * cp * 10 }, v.zoom ? wide(3.6) : v.follow ? wide(12) : 60, 1 - Math.exp(-dt * 6));
    }
    /** The dancer's own game: from the orchestra (`house`), or from the back of the stage over the dancer's shoulder (`stage`). */
    follow(dt, time) {
      const f = this.frame, d = this.dancer; this.camX += (d.x - this.camX) * (1 - Math.exp(-dt * 2));
      if (this.view === 'stage') this._look(f.toWorld(this.camX * 0.55, 14.2, 4.5, {}), f.toWorld(this.camX * 0.8, -14, 6.2, {}), 62);
      else this._look(f.toWorld(this.camX * 0.5 + 0.6 * Math.sin(time * 0.13), -7.2, 3.3, {}), f.toWorld(this.camX * 0.82, 9, 3.05, {}), 44);
    }
    /** A slow look round the house, behind the menus. */
    overview(t) { const f = this.frame, a = 0.62 + 0.2 * Math.sin(t * 0.06); this._look(f.toWorld(Math.sin(a) * 47, -Math.cos(a) * 47, 27 + Math.sin(t * 0.07), {}), f.toWorld(-3, 4, 9, {}), 58); }

    restoreCamera() { const cam = this.game.render.camera; cam.fov = this._fov; cam.updateProjectionMatrix(); }
    dispose() {
      this.game.render.canopyShadow(this.awning, false);
      if (this.renderer) this.renderer.localClippingEnabled = this._lc;
      for (const g of this.looks.values()) g.dispose();
      this.game.world.destroy(this.entity);     // RenderSync removes the group and frees its geometry
    }
  }
  C.Frame = Frame; C.Stage = Stage;
})(window.Rome);
