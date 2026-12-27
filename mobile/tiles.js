/**
 * The city in tiles, as tools/mobile/pack.js wrote them: which ones are shown, in how much detail, and what of them is solid.
 * The files are classic scripts that call `window.romePart(name, text)`, so that the page opens from disk like the game. The
 * work of unpacking them is done in two workers where the browser allows it, else on the page itself.
 */
(function (Rome) {
  'use strict';

  const phone = (Rome.phone = Rome.phone || {});
  const REACH = { near: 100, mid: 270, far: 640 }; // m up to which a level is shown, at a detail of 1
  const HOLD = 1.14; // a tile goes back to less detail only this much further out
  const LOADS = 5; // files asked for at a time
  const KEEP = 24e6; // letters of parts that came in a file with others and were not wanted yet
  const SOLID = 40; // m round the player where walls and floors are kept ready
  const ROOMS = 75; // m from a building at which its furniture is brought in, whatever the detail
  const LEVELS = ['near', 'mid', 'far'];
  const DATA = 'mobile/data/'; // the page counts its paths from the top of the game (`base` in index.html)

  /** Unpacks one part. It runs in a worker too, so it uses nothing from outside itself. */
  async function unpack(text) {
    const packed = atob(text), raw = new Uint8Array(packed.length);
    for (let i = 0; i < raw.length; i++) raw[i] = packed.charCodeAt(i);
    const bytes = await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer();
    const size = new DataView(bytes).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 4, size))), bin = new Uint8Array(bytes, 4 + size);

    /** Three columns of numbers kept as steps, into `out` with `width` numbers a row. */
    const steps = (from, n, out, width) => {
      for (let k = 0; k < 3; k++) {
        const lo = from + k * 2 * n, hi = lo + n;
        for (let i = 0, v = 0; i < n; i++) { v = (v + bin[lo + i] + (bin[hi + i] << 8)) & 65535; out[i * width + k] = v; }
      }
    };
    /** The rows of gather.js `recent`: `use(i, row)` gets the place of each in `width` columns of `fresh` rows from `from`. */
    const recent = (n, [at, fresh], use) => {
      const last = new Int32Array(255);
      for (let i = 0, next = 0; i < n; i++) {
        const back = bin[at + i], row = back === 255 ? next++ : last[back];
        if (back) last.copyWithin(1, 0, back === 255 ? 254 : back);
        last[0] = row;
        use(i, at + n + row, fresh);
      }
    };
    /** The numbers of gather.js `again`, into the columns `cols` of `out`, four numbers a row. */
    const again = (n, [at, fresh], out, cols) => {
      for (let i = 0, next = 0; i < n; i++) {
        const back = bin[at + i];
        for (let k = 0; k < cols.length; k++) {
          const o = i * 4 + cols[k];
          if (back) { out[o] = out[o - back * 4]; continue; }
          const lo = at + n + k * 2 * fresh + next, w = bin[lo] | (bin[lo + fresh] << 8);
          out[o] = (i ? out[o - 4] : 0) + (w & 1 ? ~(w >> 1) : w >> 1);
        }
        if (!back) next++;
      }
    };
    function mesh(c) {
      const { n, m } = c, t = m / 3, index = new Uint32Array(m);
      for (let i = 0, top = 0; i < m; i++) { const d = bin[c.i + i] | (bin[c.i + m + i] << 8) | (bin[c.i + 2 * m + i] << 16); index[i] = top - d; if (!d) top++; }
      let count = n, pos, rest;
      if (c.g !== undefined) { // the ground: a normal for each corner
        pos = new Uint16Array(n * 4);
        rest = new Uint8Array(n * 4);
        steps(c.p, n, pos, 4);
        for (let k = 0; k < 3; k++) for (let i = 0; i < n; i++) rest[i * 4 + k] = bin[c.g + k * n + i];
      } else {
        // The normal of a triangle is read from its last corner (`flat`): one that no other triangle uses so, or uses for the same normal, else a copy.
        const own = new Int32Array(n).fill(-1), copies = [], facing = new Int32Array(t);
        recent(t, c.f, (i, at, step) => { facing[i] = bin[at] | (bin[at + step] << 8) | (bin[at + 2 * step] << 16) | (bin[at + 3 * step] << 24); }); // and its grade
        for (let i = 0; i < t; i++) {
          const N = facing[i], o = i * 3, a = index[o], b = index[o + 1], d = index[o + 2];
          const last = own[d] === N ? 2 : own[b] === N ? 1 : own[a] === N ? 0 : own[d] < 0 ? 2 : own[b] < 0 ? 1 : own[a] < 0 ? 0 : 3;
          if (last === 3) { copies.push(d, N); index[o + 2] = count++; continue; }
          if (last === 1) { index[o] = d; index[o + 1] = a; index[o + 2] = b; } else if (last === 0) { index[o] = b; index[o + 1] = d; index[o + 2] = a; }
          own[index[o + 2]] = N;
        }
        pos = new Uint16Array(count * 4);
        rest = new Uint8Array(count * 8);
        again(n, c.x, pos, [0, 2]);
        again(n, c.y, pos, [1]);
        recent(n, c.c, (i, at, step) => {
          for (let k = 0; k < 3; k++) rest[i * 8 + k] = bin[at + k * step];
          rest[i * 8 + 3] = bin[c.o + i];
          pos[i * 4 + 3] = bin[at + 3 * step] | (bin[at + 4 * step] << 8);
        });
        const face = (i, N) => { rest[i * 8 + 4] = N & 255; rest[i * 8 + 5] = (N >> 8) & 255; rest[i * 8 + 6] = (N >> 16) & 255; rest[i * 8 + 7] = N >>> 24; };
        for (let i = 0; i < n; i++) if (own[i] >= 0) face(i, own[i]);
        for (let i = 0; i < copies.length; i += 2) {
          const to = n + i / 2, from = copies[i];
          pos.copyWithin(to * 4, from * 4, from * 4 + 4);
          rest.copyWithin(to * 8, from * 8, from * 8 + 4);
          face(to, copies[i + 1]);
        }
      }
      const out = { min: c.min, max: c.max, s: c.s, pos, rest, index: count < 65536 ? new Uint16Array(index) : index };
      if (c.h !== undefined) {
        out.hard = bin.slice(c.h, c.h + Math.ceil(t / 8));
        out.more = new Uint16Array(c.rn * 3);
        steps(c.r, c.rn, out.more, 3);
      }
      return out;
    }
    if (head.life) return { head, bin };
    if (head.shapes) {
      const all = (list) => (list || []).map(([key, c]) => ({ key, box: c.box, hard: c.hard ? new Float32Array(bin.slice(c.hard[0], c.hard[0] + c.hard[1] * 4).buffer) : null, mesh: mesh(c) }));
      return { head: { props: head.props, doors: head.doors, people: head.people }, kinds: all(head.kinds), leaves: all(head.leaves), things: all(head.things), glow: all(head.glow) };
    }
    if (!head.map) return mesh(head);
    return { head, bin, meshes: { water: head.water.map(mesh), beyond: head.beyond.map(mesh) } };
  }

  /** The workers: `run(text)` gives what `unpack` makes of it. */
  class Unpacker {
    constructor() {
      this.waiting = new Map();
      this.next = 0;
      this.workers = [];
      try {
        const code = unpack.toString() + `
          onmessage = (e) => unpack(e.data.text).then((out) => postMessage({ id: e.data.id, out }, [out.pos, out.rest, out.index, out.hard, out.more, out.bin].filter(Boolean).map((a) => a.buffer)), (err) => postMessage({ id: e.data.id, error: String(err) }));`;
        const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
        for (let i = 0; i < 2; i++) {
          const w = new Worker(url);
          w.onmessage = ({ data }) => { this.sound = true; const p = this.waiting.get(data.id); this.waiting.delete(data.id); if (data.error) p.no(new Error(data.error)); else p.yes(data.out); };
          w.onerror = () => this._without();
          this.workers.push(w);
        }
      } catch (e) { this.workers = []; }
    }

    /** The browser lets no worker run here: the page does what they were given. */
    _without() {
      if (this.sound) return;
      this.workers = [];
      for (const p of this.waiting.values()) unpack(p.text).then(p.yes, p.no);
      this.waiting.clear();
    }

    run(text) {
      if (!this.workers.length) return unpack(text);
      return new Promise((yes, no) => {
        const id = this.next++;
        this.waiting.set(id, { yes, no, text: this.sound ? '' : text });
        this.workers[id % this.workers.length].postMessage({ id, text });
      });
    }
  }

  // ---- files ----
  const texts = new Map(); // name of a part -> its text, the oldest first
  let held = 0;
  window.romePart = (name, text) => { if (!texts.has(name)) { texts.set(name, text); held += text.length; } };
  const loading = new Map(); // file -> promise
  function load(file) {
    if (!loading.has(file)) {
      loading.set(file, new Promise((res, rej) => {
        const el = document.createElement('script');
        const end = (how) => { el.remove(); loading.delete(file); how(); };
        el.src = DATA + file + '.js';
        el.onload = () => end(res);
        el.onerror = () => end(() => rej(new Error(DATA + file + '.js could not be loaded')));
        document.head.append(el);
      }));
    }
    return loading.get(file);
  }
  /** The text of a part of `file`. It is handed out once. */
  async function textOf(name, file) {
    if (!texts.has(name)) await load(file);
    const text = texts.get(name);
    if (text === undefined) throw new Error(name + ' is not in ' + DATA + file + '.js');
    texts.delete(name);
    held -= text.length;
    for (const [k, t] of texts) { if (held < KEEP) break; texts.delete(k); held -= t.length; }
    return text;
  }

  const unpacker = new Unpacker();
  /** An unpacked part of `file`. */
  phone.part = async (name, file) => unpacker.run(await textOf(name, file));
  phone.shared = async () => unpacker.run(await textOf('shared', 'shared'));

  /** The three.js mesh of an unpacked one. `keep`: its arrays stay in memory, for `solidOf`. */
  phone.mesh = function (c, material, keep) {
    const g = new THREE.BufferGeometry(), width = c.rest.length / (c.pos.length / 4), P = new THREE.InterleavedBuffer(c.pos, 4), R = new THREE.InterleavedBuffer(c.rest, width);
    g.setAttribute('position', new THREE.InterleavedBufferAttribute(P, 4, 0, false));
    if (width === 8) g.setAttribute('aCol', new THREE.InterleavedBufferAttribute(R, 4, 0, true));
    g.setAttribute('aNor', new THREE.InterleavedBufferAttribute(R, 4, width - 4, true));
    g.setIndex(new THREE.BufferAttribute(c.index, 1));
    // the sphere is asked for in the frame of the mesh, which is stretched alike on both sides but not upwards
    const half = [0, 1, 2].map((k) => (c.max[k] - c.min[k]) / 2);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(...half.map((v, k) => v / c.s[k])), Math.hypot(...half) / Math.min(...c.s));
    for (const x of [P, R, g.index]) x.onUpload(function () { this.array = null; }); // the page keeps no copy
    const mesh = new THREE.Mesh(g, material);
    mesh.position.fromArray(c.min);
    mesh.scale.fromArray(c.s);
    mesh.updateMatrix();
    mesh.updateMatrixWorld(true);
    mesh.matrixAutoUpdate = false;
    if (keep) mesh.userData.solid = { pos: c.pos, index: c.index, hard: c.hard, more: c.more, min: c.min, s: c.s };
    return mesh;
  };

  /** An unpacked mesh as a geometry that many copies can be drawn of: its corners in metres, and the same attributes. */
  phone.shape = function (c) {
    const n = c.pos.length / 4, pos = new Float32Array(n * 4), g = new THREE.BufferGeometry(), R = new THREE.InterleavedBuffer(c.rest, 8);
    for (let i = 0; i < n * 4; i++) { const k = i & 3; pos[i] = k < 3 ? c.min[k] + c.pos[i] * c.s[k] : c.pos[i]; }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 4));
    g.setAttribute('aCol', new THREE.InterleavedBufferAttribute(R, 4, 0, true));
    g.setAttribute('aNor', new THREE.InterleavedBufferAttribute(R, 4, 4, true));
    g.setIndex(new THREE.BufferAttribute(c.index, 1));
    return g;
  };

  /** The solid triangles of a mesh, nine numbers each. Those of the ground and of water are all of them. */
  phone.solidOf = function ({ pos, index, hard, more, min, s }) {
    let n = 0;
    const t = index.length / 3, is = (i) => !hard || (hard[i >> 3] >> (i & 7)) & 1;
    for (let i = 0; i < t; i++) if (is(i)) n++;
    const out = new Float32Array(n * 9 + (more ? more.length : 0));
    let o = 0;
    for (let i = 0; i < t; i++) if (is(i)) for (let k = 0; k < 3; k++) { const v = index[i * 3 + k] * 4; for (let a = 0; a < 3; a++) out[o++] = min[a] + pos[v + a] * s[a]; }
    if (more) for (let i = 0; i < more.length; i++) out[o++] = min[i % 3] + more[i] * s[i % 3];
    return out;
  };

  /** How far the point p is from a box, in metres. */
  const away = (p, min, max) => Math.hypot(Math.max(min[0] - p.x, 0, p.x - max[0]), Math.max(min[1] - p.y, 0, p.y - max[1]), Math.max(min[2] - p.z, 0, p.z - max[2]));

  phone.Tiles = class {
    /** `solids` and `land` are two CollisionWorlds: what is built, and the bare ground. `onChange(min, max)`: what stands in that box was drawn anew. */
    constructor(scene, materials, solids, land, onChange) {
      const T = window.ROME_TILES;
      Object.assign(this, { scene, materials, solids, land, onChange, group: T.group, detail: 1, ahead: null, triangles: 0, errors: 0, failed: 0 }); // `failed`: how many files in a row did not come
      this.ground = new THREE.Group();
      this.city = new THREE.Group();
      scene.add(this.ground, this.city);
      const make = (name, min, max, count) => ({ name, min, max, count, shown: null, want: null, busy: null, mesh: null, solid: false, rest: 0, d: 0 });
      this.tiles = Object.entries(T.tiles).map(([name, t]) => make(name, t[0], t[1], { near: t[2], mid: t[3], far: t[4] }));
      // The furniture of a building is a tile that is there in full or not at all.
      for (const [name, [min, max, count]] of Object.entries(T.rooms || {})) this.tiles.push(Object.assign(make(name, min, max, { near: count }), { rooms: true }));
      this.grounds = Object.entries(T.ground).map(([name, g]) => make(name, g[0], g[1], { ground: g[2] }));
      this.ready = []; // unpacked and not in the scene yet
      this.busy = 0;
    }

    get far() { return REACH.far * (0.4 + 0.6 * this.detail); }

    _file(t, level) {
      if (t.rooms) return t.name;
      const G = this.group[level];
      if (level === 'ground') return 'g' + Math.floor(+t.name.slice(1) / G);
      const [c, r] = t.name.split('_').map(Number);
      return level[0] + Math.floor(c / G) + '_' + Math.floor(r / G);
    }

    /** Chooses what is to be shown round `p`, and round where a tour will soon be (`ahead`), and asks for what is missing: first where nothing is yet, then what is nearest. */
    choose(p) {
      const spots = this.ahead || [];
      const far = this.far, near = REACH.near * this.detail, mid = REACH.mid * this.detail, asked = [];
      for (const t of this.tiles) {
        const d = spots.reduce((least, q) => Math.min(least, away(q, t.min, t.max) * 1.15 + 10), (t.d = away(p, t.min, t.max))), at = LEVELS.indexOf(t.shown), edge = (r, level) => (at >= 0 && at <= level ? r * HOLD : r);
        t.want = t.rooms ? (d < edge(ROOMS, 0) ? 'near' : null) : d < edge(near, 0) ? 'near' : d < edge(mid, 1) ? 'mid' : d < edge(far, 2) ? 'far' : null;
        if (!t.want && t.shown) this._drop(t);
        else if (t.want && t.want !== t.shown && !t.busy && performance.now() > t.rest) asked.push(t);
      }
      for (const t of this.grounds) {
        t.d = away(p, t.min, t.max);
        t.want = t.d < far * (t.shown ? 1.1 : 1) ? 'ground' : null;
        if (!t.want && t.shown) this._drop(t);
        else if (t.want && !t.shown && !t.busy && performance.now() > t.rest) asked.push(t);
      }
      asked.sort((a, b) => (a.shown ? 1e5 : a.want === 'ground' ? -500 : 0) + a.d - (b.shown ? 1e5 : b.want === 'ground' ? -500 : 0) - b.d);
      for (const t of asked) { if (this.busy >= LOADS) break; this._fetch(t, t.want); }
      this.asked = asked.length;
    }

    async _fetch(t, level) {
      if (!t.count[level]) { this._show(t, level, null); return; } // nothing there at that level
      t.busy = level;
      this.busy++;
      try {
        const letter = level === 'ground' || t.rooms ? '' : level[0];
        const text = await textOf(letter + t.name, this._file(t, level));
        this.ready.push([t, level, await unpacker.run(text)]);
        this.failed = 0;
      } catch (e) {
        this.errors++;
        this.failed++;
        t.rest = performance.now() + 4000;
        t.busy = null;
        console.warn(e.message);
      }
      this.busy--;
    }

    /** Puts some of what has come into the scene: a few big ones in one frame would be felt. */
    settle(most) {
      for (let n = 0; n < most && this.ready.length; n++) {
        const [t, level, c] = this.ready.shift();
        t.busy = null;
        if (t.want === level || (!t.shown && t.want)) this._show(t, level, c);
      }
    }

    _clear(t) {
      if (t.mesh) { t.mesh.parent.remove(t.mesh); t.mesh.geometry.dispose(); this.triangles -= t.count[t.shown]; }
      if (t.solid) { (t.shown === 'ground' ? this.land : this.solids).remove(t.name); t.solid = false; }
      t.mesh = null;
    }

    _show(t, level, c) {
      this._clear(t);
      t.shown = level;
      if (c) {
        t.mesh = phone.mesh(c, level === 'ground' ? this.materials.ground : this.materials.city, level === 'near' || level === 'ground');
        (level === 'ground' ? this.ground : this.city).add(t.mesh);
        this.triangles += t.count[level];
      } else if (level === 'near') t.solid = true;
      if (level !== 'ground') this.onChange(t.min, t.max);
    }

    _drop(t) {
      this._clear(t);
      t.shown = null;
      t.solid = false;
    }

    /** Keeps what is solid round `p` ready, one tile at a call. */
    harden(p) {
      for (const list of [this.grounds, this.tiles]) {
        for (const t of list) {
          if (!t.mesh || !t.mesh.userData.solid) continue;
          const world = list === this.tiles ? this.solids : this.land, d = Math.hypot(Math.max(t.min[0] - p.x, 0, p.x - t.max[0]), Math.max(t.min[2] - p.z, 0, p.z - t.max[2]));
          if (t.solid && d > SOLID * 2) { world.remove(t.name); t.solid = false; }
          if (!t.solid && d < SOLID) { world.add(t.name, phone.solidOf(t.mesh.userData.solid)); t.solid = true; return; }
        }
      }
    }

    /** Whether all that can be stood on or run into at (x, z) is there. */
    solidRound(x, z) {
      const lacks = (t) => !t.solid && x > t.min[0] - 2 && x < t.max[0] + 2 && z > t.min[2] - 2 && z < t.max[2] + 2;
      return !this.grounds.some(lacks) && !this.tiles.some((t) => t.count.near && lacks(t));
    }

    /** How far one can go from the last place chosen for before something is missing. */
    whole() {
      let r = this.far;
      for (const t of this.tiles) if (t.want && !t.shown && !t.rooms && t.d < r) r = t.d;
      for (const t of this.grounds) if (t.want && !t.shown && t.d < r) r = t.d;
      return r;
    }

    /** Share of what is wanted within `r` m of the last place chosen for that is shown in some detail; `full`: in all the detail it should have. */
    share(r, full) {
      let all = 0, there = 0;
      for (const t of this.tiles.concat(this.grounds)) if (t.want && t.d < r) { all++; if (full ? t.shown === t.want : t.shown) there++; }
      return all ? there / all : 1;
    }
  };
})(window.Rome);
