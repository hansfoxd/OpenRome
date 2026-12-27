/**
 * Tracks: the ruts of the rural roads, worn into the ground itself.
 *
 * A rural road has no surface of its own. The ground runs on under it uncut, and what is drawn here is only the bare earth of
 * the ruts, blended over it: pieces that lie in the ground's own triangles, with its normals and its shader (`track` in
 * render/textures.js). So between the ruts and beside them it is the field, and a track has no edge anywhere. A point carries how far it is from the middle of the track, in metres, and its wear: 0 none,
 * 1 two ruts with grass between them, up to 2 bare in more and more patches (`busy` of the road), 2 bare earth over the whole width (at a gate, and where it meets a paved road).
 *
 * Where a road ends by itself the ruts run out. Where a farm's gate is near (world/farms.js, `gates`), they lead on to it.
 * Where rural roads meet, a pair of ruts turns from each into each of the others, as carts do (`_turns`).
 * A path of plain earth (kind `footpath`, paving `terrena`) is worn into the ground in the same way: bare from side to side, without ruts.
 * They are drawn in tiles for the whole map, apart from the chunks. `redo` draws tiles again after an edit.
 */
(function (Rome) {
  'use strict';

  const TILE = 8; // chunks to the side of a tile
  const LIFT = 0.004; // m over the ground, so that the crosshair meets the track first; the drawing order is by polygonOffset
  const HALF = 1.5; // m, the half width that the ruts are laid out for; a narrower track has them closer together
  const BEND = 0.04; // m: samples this near a straight line are drawn as one piece
  const FADE = 5; // m over which the ruts run out at a loose end
  const WORN = 5; // m over which the bare earth at a gate or a paved road turns into ruts
  const TURN = 2; // samples before a loose end from which the ruts bend to the gate there
  const SHARP = -0.42; // cosine of the sharpest turn that carts take where roads meet, unless there is no other way on
  const MERGE = 3; // m over which a turn shows only by and by beside the ruts it leaves
  const JOIN = 3; // samples along a road from the place nearest to a gate, to where the ruts from the gate join its own
  const REACH = 17; // m from a gate to the road that it is joined to

  /** How worn a track is `d` m from an end: at a loose end, at a gate or a paved road, or neither. */
  const wearAt = (how, d) => (how === 'loose' ? Math.min(1, d / FADE) : how === 'worn' ? 1 + Math.max(0, 1 - d / WORN) : 1);

  /** How worn the middle of a track is: a path, which feet have made, is bare all over, a road as much as it is used (`busy` in plan/schema.js). */
  const base = (e) => (e.kind === 'footpath' ? 2 : 1 + (e.record.busy || 0));

  class Tracks {
    constructor(plan, terrain, render) {
      this.plan = plan;
      this.terrain = terrain;
      this.render = render;
      this.meshes = new Map(); // tile -> mesh
    }

    /** Draws them all, and from then on again wherever the ground is shaped by hand. Not in the constructor: farmwork.js makes one only to ask for its gates. */
    build() {
      this.terrain.onShaped = (box) => this.redo(this._chunksOf(box));
      this._draw(null);
    }

    /** Draws the tiles of these chunks ('col,row') again, and of those beside them. */
    redo(chunks) {
      const only = new Set();
      for (const key of chunks) {
        const [c, r] = key.split(',').map(Number);
        for (const i of [c - 1, c + 1]) for (const j of [r - 1, r + 1]) only.add(Math.floor(i / TILE) + ',' + Math.floor(j / TILE)); // a road reaches past its chunk
      }
      if (only.size) this._draw(only);
    }

    _chunksOf(box) {
      const p = this.plan, out = [];
      for (let c = p.chunkCol(box[0] - 10); c <= p.chunkCol(box[2] + 10); c++) for (let r = p.chunkRow(box[1] - 10); r <= p.chunkRow(box[3] + 10); r++) out.push(c + ',' + r);
      return out;
    }

    _draw(only) {
      const tiles = this.pieces(only);
      for (const key of only || tiles.keys()) {
        const t = tiles.get(key), g = new THREE.BufferGeometry();
        let mesh = this.meshes.get(key);
        if (!t && !mesh) continue;
        if (t) {
          g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(t.pos), 3));
          g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(t.nor), 3));
          g.setAttribute('aTex', new THREE.BufferAttribute(new Float32Array(t.tex), 3));
        }
        if (mesh) { mesh.geometry.dispose(); mesh.geometry = g; } else {
          mesh = new THREE.Mesh(g, this.render.trackMaterial);
          mesh.renderOrder = -1; // before all else that is blended
          Object.assign(mesh.userData, { castShadow: false, noFarShadow: true });
          this.meshes.set(key, mesh);
          this.render.addStatic(mesh);
        }
        mesh.visible = !!t;
        mesh.userData.owners = t ? t.owners : [];
      }
    }

    /** The triangles of the tracks by tile ('i,j'; those of `only`, or all): { pos, nor, tex, owners }. */
    pieces(only) {
      const plan = this.plan, net = plan.roads, tiles = new Map(), layer = Rome.textures.of('ground').layer;
      if (!net || !net.edges) return tiles;
      let id = '';
      /** A triangle of points [x, z, middle, wear], laid in the triangles of the ground. */
      const tri = (a, b, c) => {
        const mx = (a[0] + b[0] + c[0]) / 3, mz = (a[1] + b[1] + c[1]) / 3;
        const key = Math.floor(plan.chunkCol(mx) / TILE) + ',' + Math.floor(plan.chunkRow(mz) / TILE);
        if ((only && !only.has(key)) || (plan.limit && !plan.built(mx, mz))) return;
        const det = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
        if (Math.abs(det) < 1e-6) return;
        let t = tiles.get(key);
        if (!t) tiles.set(key, (t = { pos: [], nor: [], tex: [], owners: [] }));
        const last = t.owners[t.owners.length - 1];
        if (!last || last.id !== id) t.owners.push({ from: t.pos.length / 9, kind: 'streets', id });
        const add = (p) => {
          const v = ((p[0] - a[0]) * (c[1] - a[1]) - (p[1] - a[1]) * (c[0] - a[0])) / det, w = ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / det;
          t.pos.push(p[0], this.terrain.meshHeightAt(p[0], p[1]) + LIFT, p[1]);
          t.nor.push(...this.terrain.meshNormalAt(p[0], p[1]));
          t.tex.push(a[2] + (b[2] - a[2]) * v + (c[2] - a[2]) * w, a[3] + (b[3] - a[3]) * v + (c[3] - a[3]) * w, layer);
        };
        for (const q of this.terrain.drape([[a[0], a[1]], [b[0], b[1]], [c[0], c[1]]])) {
          let turn = 0; // which way round the piece goes
          for (let k = 0; k < q.length; k++) { const s = q[k], e = q[(k + 1) % q.length]; turn += s[1] * e[0] - s[0] * e[1]; }
          const up = turn > 0;
          for (let k = 1; k < q.length - 1; k++) { add(q[0]); add(q[up ? k : k + 1]); add(q[up ? k + 1 : k]); }
        }
      };
      /** A strip along places { x, z, nx, nz, half, wear }. */
      const strip = (S) => {
        const L = (s) => [s.x + s.nx * s.half, s.z + s.nz * s.half, Math.max(HALF, s.half), s.wear];
        const R = (s) => [s.x - s.nx * s.half, s.z - s.nz * s.half, -Math.max(HALF, s.half), s.wear];
        for (let i = 0; i < S.length - 1;) {
          let j = i + 1;
          while (j + 1 < S.length && j - i < 12 && straight(S, i, j + 1)) j++;
          const a = S[i], b = S[j];
          tri(L(a), L(b), R(b));
          tri(L(a), R(b), R(a));
          i = j;
        }
      };

      const gates = this.gates(net), joined = new Set(gates.filter((g) => g.end).map((g) => g.end));
      const isTrack = Rome.roads.isTrack;
      for (const e of net.edges) {
        const S = e.samples, n = S.length;
        if (!isTrack(e) || n < 2) continue;
        id = e.record.id;
        const how = [e.from, e.to].map((node) => (node.ends.length < 2 ? (joined.has(node) ? '' : 'loose') : node.ends.every((q) => isTrack(q.edge)) ? '' : 'worn'));
        const at = new Float32Array(n);
        for (let i = 1; i < n; i++) at[i] = at[i - 1] + Math.hypot(S[i].x - S[i - 1].x, S[i].z - S[i - 1].z);
        const cut = [e.from, e.to].map((node) => (joined.has(node) ? turnAt(n) : 0)); // from there `gates` leads on
        strip(S.map((s, i) => {
          const a = wearAt(how[0], at[i]), b = wearAt(how[1], at[n - 1] - at[i]);
          return { x: s.x, z: s.z, nx: s.nx, nz: s.nz, half: s.half, wear: Math.min(a, 1) * Math.min(b, 1) * Math.max(a, b, base(e)) };
        }).slice(cut[0], n - cut[1]));
      }
      for (const node of net.nodes) {
        const M = node.mouths;
        if (!M || !M.every((m) => isTrack(m.e.edge))) continue;
        id = M[0].e.edge.record.id;
        for (const path of this._turns(M)) strip(path);
      }
      for (const g of gates) { id = g.id; strip(g.path); }
      return tiles;
    }

    /** The ways between the mouths `M` of a junction of tracks, each as places for a strip. */
    _turns(M) {
      const out = [], cos = (a, b) => -(a.away[0] * b.away[0] + a.away[1] * b.away[1]); // 1: straight on
      const on = M.map((m) => M.reduce((best, q) => (q !== m && (!best || cos(m, q) > cos(m, best)) ? q : best), null)); // the way on from each
      M.forEach((a, i) => M.forEach((b, j) => {
        if (j <= i || (cos(a, b) < SHARP && on[i] !== b && on[j] !== a)) return;
        const p = a.sample, q = b.sample, far = Math.hypot(q.x - p.x, q.z - p.z), path = curve([p.x, p.z], [q.x, q.z], a.away.map((v) => -v), b.away, far * (1 + 0.17 * (1 - cos(a, b))));
        const by = (d, main) => (main ? 1 : Math.min(1, d / MERGE)), n = path.length - 1;
        path.forEach((s, k) => { s.half = p.half + ((q.half - p.half) * k) / n; s.wear = Math.max(base(a.e.edge), base(b.e.edge)) * Math.min(by((k / n) * far, on[i] === b), by((1 - k / n) * far, on[j] === a)); });
        out.push(path);
      }));
      return out;
    }

    /** The way from each farm's gate to the road by it, two of them, one each way, where it is a track that goes on: { id, end, path }, `end` the node at the loose end that it joins, if it is one. */
    gates(net) {
      const src = (this.plan.derivedSources || {}).farms, out = [];
      if (!src || !src.gates) return out;
      const near = new Map(), cell = (x, z) => Math.floor(x / 16) + ',' + Math.floor(z / 16);
      for (const e of net.edges) {
        if (e.unseen || !e.record || Rome.roadkinds.of(e.kind).draw.stairs) continue;
        e.samples.forEach((s, i) => { const k = cell(s.x, s.z); if (!near.has(k)) near.set(k, []); near.get(k).push([e, i]); });
      }
      for (const { p, dir } of src.gates) {
        let best = null, d = REACH;
        for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const [e, k] of near.get(cell(p[0] + i * 16, p[1] + j * 16)) || []) {
          const s = e.samples[k], l = Math.hypot(s.x - p[0], s.z - p[1]);
          if (l < d) { d = l; best = [e, k]; }
        }
        if (!best) continue;
        const [e, k] = best, S = e.samples, n = S.length, track = Rome.roads.isTrack(e);
        const end = track && e.from.ends.length < 2 && k < 4 ? 0 : track && e.to.ends.length < 2 && k > n - 5 ? 1 : -1;
        const lead = (to, way, last) => { // a curve that leaves the gate straight ahead and arrives in line with the road
          const far = Math.hypot(to[0] - p[0], to[1] - p[1]), node = end < 0 ? null : end ? e.to : e.from;
          if (far < 0.4) { if (node) out.push({ id: e.record.id, end: node, path: [] }); return; }
          const path = curve(p, to, dir, way, far * 1.1), N = path.length - 1;
          path.forEach((s, i) => { s.half = HALF; s.wear = Math.max(wearAt('worn', (i / N) * far), last((1 - i / N) * far)); });
          out.push({ id: e.record.id, end: node, path });
        };
        if (end >= 0) {
          const s = S[end ? n - 1 - turnAt(n) : turnAt(n)], g = end ? -1 : 1;
          lead([s.x, s.z], [s.tx * g, s.tz * g], () => 1);
        } else if (track) {
          for (const g of [-1, 1]) {
            const s = S[Math.max(0, Math.min(n - 1, k + g * JOIN))];
            if (s !== S[k]) lead([s.x, s.z], [s.tx * g, s.tz * g], () => 1);
          }
        } else {
          const s = S[k], side = (p[0] - s.x) * s.nx + (p[1] - s.z) * s.nz > 0 ? 1 : -1, off = s.half - 0.05;
          lead([s.x + s.nx * side * off, s.z + s.nz * side * off], [-s.nx * side, -s.nz * side], (d) => wearAt('worn', d));
        }
      }
      return out;
    }
  }

  /** The places { x, z, nx, nz } of a curve from `a`, where it goes the way `from`, to `b`, where it goes the way `to`; `bow`: how far it keeps to these. */
  function curve(a, b, from, to, bow) {
    const N = Math.max(8, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]))), path = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N, u = t * t * (3 - 2 * t), v = t * (1 - t) * (1 - t) * bow, w = t * t * (t - 1) * bow;
      path.push({ x: a[0] + (b[0] - a[0]) * u + from[0] * v + to[0] * w, z: a[1] + (b[1] - a[1]) * u + from[1] * v + to[1] * w });
    }
    path.forEach((s, i) => {
      const p = path[Math.max(0, i - 1)], q = path[Math.min(N, i + 1)], l = Math.hypot(q.x - p.x, q.z - p.z) || 1, t = i === 0 ? from : i === N ? to : [(q.x - p.x) / l, (q.z - p.z) / l];
      s.nx = -t[1]; s.nz = t[0];
    });
    return path;
  }

  /** How many samples of a road of `n` a turn to a gate takes the place of. */
  const turnAt = (n) => Math.min(TURN, Math.floor((n - 2) / 2));

  /** Whether the places i to j of `S` can be drawn as one piece: on a line, of one width, and wear even along it. */
  function straight(S, i, j) {
    const a = S[i], b = S[j], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1;
    if (Math.abs(a.half - b.half) > 0.01 || a.nx * b.nx + a.nz * b.nz < 0.9995) return false;
    for (let k = i + 1; k < j; k++) {
      const s = S[k], t = ((s.x - a.x) * dx + (s.z - a.z) * dz) / (l * l);
      if (Math.abs((s.x - a.x) * dz - (s.z - a.z) * dx) / l > BEND || Math.abs(s.wear - a.wear - (b.wear - a.wear) * t) > 0.03) return false;
    }
    return true;
  }

  Object.assign(Tracks, { curve, TURN }); // for the carts that follow the ruts (world/farmwork.js)
  Rome.Tracks = Tracks;
})(window.Rome);
