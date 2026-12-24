/**
 * The table of the dice mode: the gaming board, dice and knucklebones, pieces, coins, the cup, the players round it and the camera. It
 * stands on the first dice table of the popina's own interior (data/interiors, the two places to sit marked `dice`), so the room is the
 * city's. Everything is one THREE.Group handed to the game through `factories.crowdField`; its frame has x to the player's right, y up
 * from the floor and z towards the player. The board is thick because it covers the dice and board that belong to the room.
 *
 * Throws are decided by the rules (sim/) before they are seen: a die flies from the cup and tumbles into the face it has to show.
 */
(function (Rome) {
  'use strict';
  const C = (Rome.dice = Rome.dice || {});
  const P = Rome.palette, F = C.fig;
  const FLOOR = 0.15, TABLE = 0.74, TOP = 0.815; // m over the floor: the room's table, and the playing surface
  const HALF = [0.405, 0.3], DIE = 0.026, PITCH = 0.0605, GAP = 0.024, ROWS = [-0.19, 0, 0.19], PIECE = [0.0195, 0.0085];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, ease = (p) => { p = clamp(p, 0, 1); return p * p * (3 - 2 * p); };
  const hex = (n) => '#' + n.toString(16).padStart(6, '0');

  /** Where the players sit: the person at the screen, then round the table by the left hand. `yaw` turns a figure to the table. */
  const SEATS = [{ x: -0.2, z: 0.8, yaw: Math.PI }, { x: -0.98, z: -0.02, yaw: Math.PI / 2 }, { x: 0.22, z: -0.82, yaw: 0 }, { x: 0.98, z: -0.02, yaw: -Math.PI / 2 }];

  function dieGeometry() {
    const g = new F.Geo(), h = DIE / 2, c = P.diceBone, k = h * 0.8, dot = (at) => at;
    // a cube with cut edges: six faces, twelve bevels, eight corners
    const ax = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], sgn = [-1, 1], v = (s, big) => ax.map((_, i) => s[i] * (i === big ? h : k));
    for (let i = 0; i < 3; i++) for (const s of sgn) { const [a, b] = [(i + 1) % 3, (i + 2) % 3], q = (x, y) => { const o = [0, 0, 0]; o[i] = s; o[a] = x; o[b] = y; return v(o, i); }; const f = [q(-1, -1), q(1, -1), q(1, 1), q(-1, 1)]; if (s < 0) f.reverse(); g.quad(...f, c); }
    for (let i = 0; i < 3; i++) for (const s of sgn) for (const t of sgn) { const a = (i + 1) % 3, b = (i + 2) % 3, q = (e, big) => { const o = [0, 0, 0]; o[i] = e; o[a] = s; o[b] = t; return v(o, big); }; const f = [q(-1, a), q(1, a), q(1, b), q(-1, b)]; if (s * t < 0) f.reverse(); f.reverse(); g.quad(...f, F.dark(c, 0.9)); }
    for (const x of sgn) for (const y of sgn) for (const z of sgn) { const s = [x, y, z], f = [v(s, 0), v(s, 1), v(s, 2)]; if (x * y * z < 0) f.reverse(); g.tri(...f, F.dark(c, 0.85)); }
    // pips: opposite sides add up to seven; ring-and-dot marks as on Roman dice
    const S = 0.27 * DIE, spots = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] };
    for (const [val, i, s] of FACES) { const a = (i + 1) % 3, b = (i + 2) % 3; for (const [x, y] of spots[val]) for (const [r, lift, col] of [[0.115, 0.0002, P.diceInk], [0.075, 0.0004, c], [0.045, 0.0006, P.diceInk]]) disc(g, i, s, a, b, x * S, y * S, r * DIE, h + lift, col); }
    return g.geometry();
  }
  function disc(g, i, s, a, b, x, y, r, h, col) { const at = (k) => { const o = [0, 0, 0], t = (k / 10) * Math.PI * 2; o[i] = s * h; o[a] = x + Math.cos(t) * r; o[b] = y + Math.sin(t) * r; return o; }, m = [0, 0, 0]; m[i] = s * h; m[a] = x; m[b] = y; for (let k = 0; k < 10; k++) { if (s > 0) g.tri(m, at(k), at(k + 1), col); else g.tri(m, at(k + 1), at(k), col); } }
  const FACES = [[1, 1, 1], [6, 1, -1], [2, 2, 1], [5, 2, -1], [3, 0, 1], [4, 0, -1]]; // value, axis, side

  /** A sheep's knucklebone, long side along x: broad and rounded on top (4), broad and hollow below (3), narrow and flat (1), narrow and dented (6). */
  const TALUS = [0.043, 0.02, 0.0265], TALUS_FACES = [[4, 1, 1], [3, 1, -1], [1, 2, 1], [6, 2, -1]];
  function talusGeometry() {
    const g = new F.Geo(), [lx, ly, lz] = TALUS, c = P.diceBone, n = 6, m = 12, wave = (u) => 0.76 + 0.24 * Math.abs(Math.cos(u * Math.PI)); // two lobes and a waist
    const ring = (i) => { const u = i / n, x = (u - 0.5) * lx, end = i === 0 || i === n ? 0.62 : 1, w = wave(u) * end, out = []; for (let k = 0; k < m; k++) { const a = (k / m) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), sq = 1 / Math.max(Math.abs(ca), Math.abs(sa)) * 0.35 + 0.65; let y = sa * sq * (ly / 2) * w, z = ca * sq * (lz / 2) * w; if (sa < -0.5) y += 0.0028 * Math.sin(u * Math.PI); if (ca < -0.5) z += 0.003 * Math.sin(u * Math.PI); out.push([x, y, z]); } return out; };
    const R = []; for (let i = 0; i <= n; i++) R.push(ring(i));
    for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { const j = (k + 1) % m; g.quad(R[i][k], R[i][j], R[i + 1][j], R[i + 1][k], k % 3 ? c : F.dark(c, 0.93)); }
    for (const [i, x] of [[0, -1], [n, 1]]) for (let k = 0; k < m; k++) { const j = (k + 1) % m, mid = [x * lx * 0.52, 0, 0]; if (x > 0) g.tri(mid, R[i][k], R[i][j], F.dark(c, 0.9)); else g.tri(mid, R[i][j], R[i][k], F.dark(c, 0.9)); }
    const marks = { 1: [0], 3: [-1, 0, 1], 4: [-1.5, -0.5, 0.5, 1.5], 6: [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5] }; // drilled dots, so that one can read them (est)
    for (const [val, ax, s] of TALUS_FACES) for (const q of marks[val]) { const x = q * 0.0054, a = 0, b = ax === 1 ? 2 : 1, h = (ax === 1 ? ly : lz) / 2 * wave(x / lx + 0.5) * 1.0 + 0.0006; const o = (t, r) => { const p = [0, 0, 0]; p[ax] = s * h; p[a] = x + Math.cos(t) * r; p[b] = Math.sin(t) * r; return p; }; for (let k = 0; k < 8; k++) { const t0 = (k / 8) * Math.PI * 2, t1 = ((k + 1) / 8) * Math.PI * 2, mid = o(0, 0), A = o(t0, 0.0018), B = o(t1, 0.0018); g.tri(mid, A, B, P.diceInk); g.tri(mid, B, A, P.diceInk); } }
    return g.geometry();
  }
  /** The turn that brings a side (axis, sign) up. */
  function upturn(ax, s) { const v = [0, 0, 0]; v[ax] = s; return new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(...v), new THREE.Vector3(0, 1, 0)); }

  class Table {
    constructor(game, rec, house) {
      this.game = game; this.rec = rec; this.house = house; this.time = 0; this.jobs = []; this.lit = [];
      const raw = Rome.data.get('interior/' + rec.modelId), sit = raw.people.spots.filter((s) => s.t === 'dice' && s.k === 'sit').slice(0, 2);
      const base = game.terrain.heightAt(rec.position[0], rec.position[1]), place = Rome.interiors.frame(rec, base), mx = (sit[0].p[0] + sit[1].p[0]) / 2, my = (sit[0].p[1] + sit[1].p[1]) / 2;
      const o = place(mx, my, FLOOR), n = place(mx, my + 1, FLOOR); // the player sits on the side of the door, and looks at the painted wall
      this.group = new THREE.Group(); this.group.userData.noFarShadow = true; this.group.position.set(...o); this.group.rotation.y = Math.atan2(n[0] - o[0], n[2] - o[2]); this.group.updateMatrixWorld(true);
      this.centre = o; this.mat = F.material(); this.view = 'sit'; this.cam = { p: new THREE.Vector3(0, 1.25, 1.1), t: new THREE.Vector3(0, 0.95, -0.5), fov: 62 }; this._fov = game.render.camera.fov; this.swing = 0;
      this.ray = new THREE.Raycaster(); this._v = new THREE.Vector3(); this._w = new THREE.Vector3();
      this._board(); this._things(); this.sitters = [];
      this.entity = game.factories.crowdField({ group: this.group });
    }
    _mesh(geo, mat, cast) { const m = new THREE.Mesh(geo, mat || this.mat); m.frustumCulled = false; m.raycast = () => {}; m.userData.noFarShadow = true; m.castShadow = !!cast; m.receiveShadow = true; this.group.add(m); return m; }

    // ---- what is on the table ------------------------------------------------------------------------------------------
    _board() {
      const g = new F.Geo(), [a, b] = HALF, w = P.wood_weathered, d = P.timber, r = 0.012;
      g.box([0, (TABLE + TOP) / 2 - 0.004, 0], [2 * a, TOP - TABLE - 0.008, 2 * b], d); // its top lies 8 mm under the painted face
      for (const s of [-1, 1]) { g.box([s * (a + r / 2), (TABLE + TOP) / 2 + 0.008, 0], [r, TOP - TABLE + 0.014, 2 * b + 2 * r], w); g.box([0, (TABLE + TOP) / 2 + 0.008, s * (b + r / 2)], [2 * a, TOP - TABLE + 0.014, r], w); }
      this.board = this._mesh(g.geometry(), null, true);
      this.faces = {};
      for (const kind of ['plain', 'lines']) {
        const map = new THREE.CanvasTexture(this._paint(kind)); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
        const geo = new THREE.PlaneGeometry(2 * a, 2 * b); geo.rotateX(-Math.PI / 2);
        const m = this._mesh(geo, F.material({ map, vertexColors: false })); m.material.customProgramCacheKey = () => 'rome-dice-board'; m.position.y = TOP; m.visible = false; this.faces[kind] = m;
      }
    }
    _paint(kind) {
      const cv = document.createElement('canvas'), k = 2000; cv.width = 2 * HALF[0] * k; cv.height = 2 * HALF[1] * k; const g = cv.getContext('2d'), W = cv.width, H = cv.height, rng = new C.Rng(77);
      g.fillStyle = hex(kind === 'plain' ? F.dark(P.woolGreen, 0.8) : P.wood_weathered); g.fillRect(0, 0, W, H);
      for (let i = 0; i < 260; i++) { g.globalAlpha = 0.03 + 0.07 * rng.next(); g.fillStyle = hex(rng.chance(0.5) ? P.timber : P.woolUndyed); const y = rng.next() * H; g.fillRect(rng.next() * W - 200, y, 300 + rng.next() * W, 1 + rng.next() * 3); }
      g.globalAlpha = 1; const px = (x) => (x + HALF[0]) * k, pz = (z) => (z + HALF[1]) * k;
      if (kind === 'plain') { g.strokeStyle = hex(P.woolOchre); g.lineWidth = 5; g.strokeRect(28, 28, W - 56, H - 56); g.lineWidth = 2; g.strokeRect(42, 42, W - 84, H - 84); return cv; }
      g.textAlign = 'center'; g.textBaseline = 'middle'; const words = this.house.board, s = PITCH * k * 0.88;
      ROWS.forEach((z, row) => {
        const line = words[row * 2] + words[row * 2 + 1];
        for (let c = 0; c < 12; c++) {
          const x = px(this.column(c)), y = pz(z); g.fillStyle = hex((c + row) % 2 ? P.diceBone : P.cloth || P.woolUndyed); g.fillRect(x - s / 2, y - s * 0.62, s, s * 1.24); g.strokeStyle = hex(P.leatherDark); g.lineWidth = 3; g.strokeRect(x - s / 2, y - s * 0.62, s, s * 1.24);
          g.fillStyle = hex(P.painted_red); g.font = Math.round(s * 0.92) + 'px Cinzel, "Trajan Pro", "Times New Roman", serif'; g.fillText(line[c], x, y + s * 0.05);
        }
        g.fillStyle = hex(P.painted_red); for (const q of [-1, 1]) { g.beginPath(); g.arc(px(0), pz(z) + q * 16, 6, 0, 7); g.fill(); } // the mark between the two words
      });
      // the way round: small arrows between the rows
      g.fillStyle = hex(P.leatherDark); g.globalAlpha = 0.7; const arrow = (x, z, dx, dz) => { g.save(); g.translate(px(x), pz(z)); g.rotate(Math.atan2(dz, dx)); g.beginPath(); g.moveTo(16, 0); g.lineTo(-10, -11); g.lineTo(-10, 11); g.fill(); g.restore(); };
      arrow(this.column(11), -0.095, 0, -1); arrow(this.column(0), -0.1, 0, 1); arrow(this.column(0), 0.1, 0, 1); for (const c of [3, 8]) { arrow(this.column(c), -0.255, -1, 0); arrow(this.column(c), 0.255, 1, 0); arrow(this.column(c), -0.063, 1, 0); }
      return cv;
    }
    column(c) { return (c - 5.5) * PITCH + (c < 6 ? -GAP / 2 : GAP / 2); }

    _things() {
      const die = dieGeometry(), talus = talusGeometry();
      this.dice = [0, 1, 2].map(() => ({ mesh: this._mesh(die, null, true), half: [DIE / 2, DIE / 2, DIE / 2] })); this.tali = [0, 1, 2, 3].map(() => ({ mesh: this._mesh(talus, null, true), half: TALUS.map((v) => v / 2) }));
      for (const d of [...this.dice, ...this.tali]) d.mesh.visible = false;
      { const g = new F.Geo(); g.limb([0, 0, 0], [0, 0.1, 0], 0.031, 0.041, P.leatherDark, 12); g.limb([0, 0.092, 0], [0, 0.103, 0], 0.0435, 0.0435, P.bronze, 12); g.limb([0, 0.008, 0], [0, 0.018, 0], 0.034, 0.035, P.bronze, 12); g.limb([0, 0.1035, 0], [0, 0.104, 0], 0.036, 0.036, P.shadow, 12); this.cup = this._mesh(g.geometry(), null, true); this.cup.visible = false; }
      { const g = new F.Geo(); g.limb([0, 0, 0], [0, 0.0022, 0], 0.0125, 0.0125, P.bronze, 10); g.limb([0, 0.0022, 0], [0, 0.0027, 0], 0.007, 0.006, P.bronze_gilt, 7); const geo = g.geometry(); this.coins = []; for (let i = 0; i < 90; i++) { const m = this._mesh(geo, null, i < 40); m.visible = false; this.coins.push({ mesh: m, on: false }); } }
      { // the pieces, white and dark, and the light under the one that is chosen
        const make = (c, d) => { const g = new F.Geo(), [r, h] = PIECE; g.limb([0, 0, 0], [0, h, 0], r, r * 0.95, c, 14); g.limb([0, h, 0], [0, h + 0.0006, 0], r * 0.66, r * 0.62, d, 14); g.limb([0, h, 0], [0, h + 0.0012, 0], r * 0.42, r * 0.4, c, 12); return g.geometry(); };
        const geo = [make(P.diceBone, P.woolOchre), make(P.painted_black, P.woolRed)]; this.pieces = [0, 1].map((w) => Array.from({ length: 15 }, () => { const m = this._mesh(geo[w], null, true); m.visible = false; return m; }));
        const ring = new THREE.RingGeometry(0.021, 0.0275, 24); ring.rotateX(-Math.PI / 2); this.marks = Array.from({ length: 14 }, () => { const m = this._mesh(ring, new THREE.MeshBasicMaterial({ color: P.bronze_gilt, transparent: true, opacity: 0.9, depthWrite: false, fog: false })); m.visible = false; m.castShadow = m.receiveShadow = false; return m; });
      }
      this.stools = [1, 3].map((s) => { const g = new F.Geo(); g.box([0, 0.43, 0], [0.36, 0.06, 0.34], P.timber); for (const x of [-0.14, 0.14]) for (const z of [-0.12, 0.12]) g.box([x, 0.2, z], [0.05, 0.4, 0.05], P.timber); const m = this._mesh(g.geometry(), null, true); m.position.set(SEATS[s].x, 0, SEATS[s].z); m.visible = false; return m; });
    }

    /** Sets the table for a game: `folk` sits down by seat (1 left, 2 opposite, 3 right; null leaves a seat empty). */
    lay(kind, folk) {
      this.kind = kind; this.jobs.length = 0; this.faces.plain.visible = kind !== 'lines'; this.faces.lines.visible = kind === 'lines'; this.bones = kind === 'tali';
      for (const s of this.sitters) if (s) { this.group.remove(s.group); s.dispose(); }
      this.sitters = [null, 1, 2, 3].map((n) => { const f = n && folk[n]; if (!f) return null; const s = new F.Sitter(f, this.mat), q = SEATS[n]; s.group.position.set(q.x, 0, q.z); s.group.rotation.y = q.yaw; this.group.add(s.group); return s; });
      this.stools[0].visible = !!folk[1]; this.stools[1].visible = !!folk[3]; this.cup.visible = false; this.hand = null;
      for (const d of [...this.dice, ...this.tali]) d.mesh.visible = false; for (const c of this.coins) { c.on = false; c.mesh.visible = false; } this.pot = 0; for (const a of this.pieces) for (const m of a) m.visible = false; this.mark([]);
    }

    // ---- moving things: a job runs from 0 to 1 over its time ---------------------------------------------------------------
    job(secs, step, done, wait) { this.jobs.push({ t: -(wait || 0), secs, step, done }); }
    get busy() { return this.jobs.some((j) => !j.idle); }

    /** The hand of seat n over the table, as a place in the table's frame. */
    _mouth(n) { return n === 0 ? [0.1, TOP + 0.13, 0.3] : n === 1 ? [-0.4, TOP + 0.14, 0.04] : n === 2 ? [0.12, TOP + 0.14, -0.31] : [0.4, TOP + 0.14, -0.04]; }
    /** Seat n takes the cup and shakes it, until `cast`. */
    shake(n) { this.hand = { n, t: 0, throwing: 0 }; this.cup.visible = true; for (const d of [...this.dice, ...this.tali]) d.mesh.visible = false; }
    rest() { this.hand = null; this.cup.visible = false; const s = this.sitters; for (const f of s) if (f) f.hand(-1); }

    /** Seat n throws; the faces are given. */
    cast(n, faces, done) {
      const rng = Math.random, set = this.bones ? this.tali : this.dice, sides = this.bones ? TALUS_FACES : FACES, m = this._mouth(n), lines = this.kind === 'lines';
      if (this.hand) this.hand.throwing = 1e-6; else this.shake(n), (this.hand.throwing = 1e-6);
      const spots = []; // where they come to lie, apart from each other
      for (let i = 0; i < faces.length; i++) for (let tries = 0; ; tries++) {
        const p = lines ? [lerp(-0.13, 0.13, (i + 0.5) / 3) + (rng() - 0.5) * 0.035, (n === 0 ? 0.095 : -0.095) + (rng() - 0.5) * 0.02] : [m[0] * 0.12 + (rng() - 0.5) * 0.24, m[2] * 0.15 + (rng() - 0.5) * 0.17];
        if (tries > 60 || spots.every((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) > 0.05)) { spots.push(p); break; }
      }
      faces.forEach((v, i) => {
        const d = set[i], f = sides.find((x) => x[0] === v), end = new THREE.Quaternion().setFromAxisAngle(this._v.set(0, 1, 0), lines ? (rng() - 0.5) * 0.7 : rng() * 6.28).multiply(upturn(f[1], f[2]));
        const [x, z] = spots[i], from = [m[0] + (rng() - 0.5) * 0.04, m[1], m[2] + (rng() - 0.5) * 0.04], dx = x - from[0], dz = z - from[2], l = Math.hypot(dx, dz) || 1, axis = new THREE.Vector3(dz / l + (rng() - 0.5) * 0.5, (rng() - 0.5) * 0.6, -dx / l + (rng() - 0.5) * 0.5).normalize(), spin = 9 + rng() * 6, q = new THREE.Quaternion(), hop = 0.035 + rng() * 0.025;
        let hits = 0; const falls = 0.3, second = 0.62;
        this.job(0.95 + rng() * 0.25, (p) => {
          d.mesh.visible = true; const s = 1 - Math.pow(1 - p, 2.2); q.setFromAxisAngle(axis, -spin * Math.pow(1 - p, 1.7)).multiply(end); d.mesh.quaternion.copy(q);
          const h = p < falls ? (from[1] - TOP) * (1 - (p / falls) ** 2) : p < second ? hop * 4 * ((p - falls) / (second - falls)) * (1 - (p - falls) / (second - falls)) : p < 0.82 ? hop * 0.9 * ((p - second) / 0.2) * (1 - (p - second) / 0.2) : 0;
          const e = this._w.set(...d.half), a = new THREE.Matrix4().makeRotationFromQuaternion(q).elements, up = Math.abs(a[1]) * e.x + Math.abs(a[5]) * e.y + Math.abs(a[9]) * e.z;
          d.mesh.position.set(from[0] + dx * s, TOP + 0.0006 + up + h, from[2] + dz * s);
          const n2 = p > 0.82 ? 3 : p > second ? 2 : p > falls ? 1 : 0; if (n2 > hits) { hits = n2; this.onSound && this.onSound('land', 1 - 0.3 * hits); }
        }, null, 0.12 + i * 0.03);
      });
      this.job(1.5, () => {}, done);
    }
    clearDice() { for (const d of [...this.dice, ...this.tali]) d.mesh.visible = false; }
    /** Dice that are used up in the board game go pale, by hiding them: `left` are the values still to play. */
    showLeft(faces, left) { const rest = left.slice(); faces.forEach((v, i) => { const k = rest.indexOf(v); if (k >= 0) rest.splice(k, 1); this.dice[i].mesh.visible = k >= 0; }); }

    // ---- coins -------------------------------------------------------------------------------------------------------------
    _heap(i) { const a = i * 2.4, r = 0.0135 * Math.sqrt(i % 30), layer = Math.floor(i / 30); return [(this.kind === 'lines' ? 0 : -0.3) + Math.cos(a) * r, (this.kind === 'lines' ? 0 : -0.2) + Math.sin(a) * r, layer]; }
    /** Seat n puts `count` coins into the pot. */
    pay(n, count) {
      const q = SEATS[n]; let k = 0;
      for (let i = 0; i < this.coins.length && k < count; i++) {
        const c = this.coins[i]; if (c.on) continue; c.on = true; const [x, z, layer] = this._heap(i), lines = this.kind === 'lines', X = lines ? 0.49 + (x) * 0.5 : x, Z = lines ? 0.02 + z * 0.8 : z, Y = (lines ? TABLE : TOP) + 0.001 + layer * 0.003 + (i % 3) * 0.0009;
        const fx = q.x * 0.62, fz = q.z * 0.62, turn = Math.random() * 6; this.job(0.42, (p) => { c.mesh.visible = true; const s = ease(p); c.mesh.position.set(lerp(fx, X, s), lerp(0.86, Y, s) + 0.1 * Math.sin(p * Math.PI), lerp(fz, Z, s)); c.mesh.rotation.set((1 - s) * 5, turn, (1 - s) * 3); }, () => this.onSound && this.onSound('coin', 0.7), k * 0.05); k++;
      }
      const s = this.sitters[n]; if (s) { s.hand(1, 0.1, 0.87, 0.52); setTimeout(() => s.hand(1), 500); }
    }
    /** The pot goes to seat n. */
    take(n) {
      const q = SEATS[n]; let k = 0;
      for (const c of this.coins) { if (!c.on) continue; const a = c.mesh.position.clone(); c.on = false; this.job(0.5, (p) => { const s = ease(p); c.mesh.position.set(lerp(a.x, q.x * 0.7, s), lerp(a.y, 0.84, s) + 0.07 * Math.sin(p * Math.PI), lerp(a.z, q.z * 0.7, s)); }, () => { if (!c.on) c.mesh.visible = false; if (this.onSound) this.onSound('coin', 0.5); }, 0.012 * k++); }
      const s = this.sitters[n]; if (s) { s.hand(1, -0.02, 0.86, 0.55); s.hand(-1, 0.02, 0.86, 0.55); setTimeout(() => { s.hand(1); s.hand(-1); }, 900); s.nod = 1; }
    }

    // ---- the pieces of the board game ----------------------------------------------------------------------------------------
    /** Where piece number k of those of owner w on letter p lies. */
    spot(w, p, k, out) {
      const side = w ? -1 : 1; out = out || new THREE.Vector3();
      if (p === 0) return out.set(-0.38 + (k % 15) * 0.0415, TABLE, side * 0.337);
      if (p === C.lines.OFF) return out.set(0.385 - Math.floor(k / 5) * 0.042, TABLE + (k % 5) * PIECE[1], side * 0.337);
      const [row, col] = C.lines.square(p), share = row === 1 ? side * 0.0215 : 0;
      return out.set(this.column(col), TOP + 0.0008 + k * PIECE[1], ROWS[row] + share);
    }
    /** Puts all pieces where the game has them; those that moved slide there in an arc, `from` a known place. */
    setPieces(pos, quick) {
      for (let w = 0; w < 2; w++) {
        const count = new Map(), list = this.pieces[w];
        pos[w].forEach((p, i) => { const k = count.get(p) || 0; count.set(p, k + 1); const m = list[i], to = this.spot(w, p, k); m.userData.p = p;
          if (quick || !m.visible) { m.visible = true; m.position.copy(to); return; }
          if (m.position.distanceTo(to) < 1e-4) return;
          const a = m.position.clone(), far = a.distanceTo(to), id = (m.userData.job = (m.userData.job || 0) + 1);
          this.job(0.28 + far * 0.45, (q) => { if (m.userData.job !== id) return; const s = ease(q); m.position.lerpVectors(a, to, s); m.position.y += (0.02 + far * 0.12) * Math.sin(q * Math.PI); }, () => this.onSound && far > 0.02 && this.onSound('piece', 1)); });
        for (let i = pos[w].length; i < 15; i++) list[i].visible = false;
      }
    }
    /** Rings of light: [{ w, p, strong }] at letters, or over the piece that is chosen. */
    mark(list) { this.lit = list; this.marks.forEach((m, i) => { const l = list[i]; m.visible = !!l; if (!l) return; this.spot(l.w, l.p, l.k || 0, m.position); if (l.k != null || l.p === 0) m.position.y += PIECE[1] + 0.0018; else m.position.y += 0.0015; m.material.color.set(l.strong ? P.lampGlow : P.bronze_gilt); m.material.opacity = l.strong ? 1 : 0.75; }); }
    /** The letter under the pointer (0: the waiting pieces, 37: those that are off), or -1. */
    pick(cx, cy) {
      const cam = this.game.render.camera, c = this.game.render.renderer.domElement.getBoundingClientRect(); this.ray.setFromCamera(new THREE.Vector2(((cx - c.left) / c.width) * 2 - 1, 1 - ((cy - c.top) / c.height) * 2), cam);
      const at = (y) => { const pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(this.group.position.y + y)); return this.ray.ray.intersectPlane(pl, this._v) ? this.group.worldToLocal(this._v.clone()) : null; };
      const q = at(TOP + 0.006); if (!q) return -1;
      if (Math.abs(q.z) < HALF[1] - 0.02) for (let row = 0; row < 3; row++) if (Math.abs(q.z - ROWS[row]) < 0.05) for (let col = 0; col < 12; col++) if (Math.abs(q.x - this.column(col)) < PITCH / 2) return row === 1 ? col + 1 : row === 0 ? 24 - col : 25 + col;
      const e = at(TABLE); if (e && Math.abs(e.z - 0.337) < 0.045) return e.x > 0.2 ? C.lines.OFF : 0; return -1;
    }

    // ---- each frame ------------------------------------------------------------------------------------------------------------
    /** A place in the table's frame as a point on the screen: { x, y } in pixels, or null when behind the camera. */
    screen(x, y, z) { const v = this._w.set(x, y, z); this.group.localToWorld(v); v.project(this.game.render.camera); return v.z > 1 ? null : { x: (v.x + 1) * window.innerWidth / 2, y: (1 - v.y) * window.innerHeight / 2 }; }
    headOf(n) { const q = SEATS[n]; return this.screen(q.x * 0.93, 1.42, q.z * 0.93); }
    /** Everyone looks at seat n (0: into the player's eyes), or at the board. */
    watch(n) { this.eyes = n; }

    update(dt) {
      this.time += dt; const t = this.time;
      for (const j of this.jobs.slice()) { j.t += dt; if (j.t < 0) continue; const p = Math.min(1, j.t / j.secs); j.step(p); if (p >= 1) { this.jobs.splice(this.jobs.indexOf(j), 1); if (j.done) j.done(); } }
      const h = this.hand;
      if (h) {
        h.t += dt; if (h.throwing) h.throwing += dt; const m = this._mouth(h.n), w = h.throwing ? 0 : 1, sx = Math.sin(t * 31) * 0.012 * w, sy = Math.sin(t * 38 + 1) * 0.016 * w, k = clamp(h.throwing / 0.13, 0, 1), dirx = -m[0], dirz = -m[2], l = Math.hypot(dirx, dirz) || 1, tilt = 0.25 + 1.65 * k;
        this.cup.position.set(m[0] + sx + (dirx / l) * -0.05, m[1] - 0.03 + sy + 0.04 * k, m[2] + (dirz / l) * -0.05); this.cup.quaternion.setFromAxisAngle(this._v.set(dirz / l, 0, -dirx / l), tilt + sx * 4);
        const s = this.sitters[h.n]; if (s) { const c = this.cup.position.clone().add(this._w.set(0, 0.045, 0)); this.group.localToWorld(c); s.group.worldToLocal(c); s.hand(-1, c.x, c.y, c.z - 0.03); s.arms[0].at.lerp(s.arms[0].to, 0.5); s.leanTo = 0.34; }
        if (h.throwing > 0.6) { if (s) s.leanTo = 0.2; this.rest(); }
      }
      this.sitters.forEach((s, n) => {
        if (!s) return; let to; if (this.eyes === 0 || (this.eyes == null && Math.sin(t * 0.31 + n * 2.1) > 0.72)) to = [0, 1.22, 0.95]; else if (this.eyes && this.eyes !== n && this.sitters[this.eyes]) to = [SEATS[this.eyes].x * 0.9, 1.16, SEATS[this.eyes].z * 0.9]; else to = [0.05 * Math.sin(t * 0.5 + n), TOP, 0];
        const v = this._v.set(...to); this.group.localToWorld(v); s.group.worldToLocal(v); s.look(v.x, v.y, v.z); s.update(dt, t);
      });
      this._camera(dt);
    }
    _camera(dt) {
      const V = { menu: [[0.3 * Math.sin(this.time * 0.09), 1.4, 1.1], [0, 0.95, -0.3], 62], sit: [[0, 1.27, 1.06], [0, 0.93, -0.35], 60], dice: [[0.02, 1.42, 0.6], [0, TOP - 0.01, -0.02], 38], lines: [[0, 1.66, 0.4], [0, TOP - 0.02, 0.062], 45] }[this.view], c = this.cam, k = 1 - Math.exp(-dt * 4.2), wide = window.innerWidth / window.innerHeight;
      c.p.lerp(this._v.set(...V[0]), k); c.t.lerp(this._w.set(...V[1]), k); const fov = wide < 1.7 ? (Math.atan(Math.tan((V[2] * Math.PI) / 360) * 1.7 / wide) * 360) / Math.PI : V[2]; c.fov += (fov - c.fov) * k; // the whole table on a narrow screen too
      const cam = this.game.render.camera; cam.position.copy(this.group.localToWorld(this._v.copy(c.p))); cam.lookAt(this.group.localToWorld(this._w.copy(c.t))); if (Math.abs(cam.fov - c.fov) > 0.01) { cam.fov = c.fov; cam.updateProjectionMatrix(); }
      if (cam.near !== 0.05) { this._near = this._near || cam.near; cam.near = 0.05; cam.updateProjectionMatrix(); }
    }
    dispose() {
      const cam = this.game.render.camera; cam.fov = this._fov; if (this._near) cam.near = this._near; cam.updateProjectionMatrix();
      for (const f of Object.values(this.faces)) f.material.map.dispose(); this.game.world.destroy(this.entity);
    }
  }
  Object.assign(C, { Table, SEATS });
})(window.Rome);
