/**
 * The part of tools/mobile/pack.js that runs inside the game: takes what the generators built and lays it out as bytes.
 * `makePacker(side)` returns { tiles, tile(key, level), rooms, room(id), props(), tours(), shared(), seen(), photo(rgb) }. Bytes travel as base64, one text for each array, parted by '|'.
 */
window.makePacker = function (SIDE) {
  'use strict';
  const game = Rome.game, streaming = game.streaming, plan = game.plan;
  Rome.leaves.on = false; // the crowns of the trees are to be in the chunks, not drawn apart (render/leaves.js)
  const SHADES = { near: 16, mid: 8, far: 4, shape: 16 }; // steps of occlusion: fewer steps, fewer corners that differ
  const GRAIN = { near: [0.01, 0.005], mid: [0.02, 0.01], far: [0.05, 0.02], shape: [0.002, 0.002] }; // m: how finely corners are kept, across and up
  const BACK = 24; // corners back that a triangle may share: a short look back packs better than the fewest corners
  const PAINTED = 15; // the mark of a floor on which the laid ground shows, in mobile/city.js too
  const PLAIN = 255; // the layer of what has no texture
  const OPENING = 14; // the mark of a window or a doorway with no room behind it (render/openings.js): its closing and a number of its own stand in place of the occlusion
  const WOOD = new THREE.Color(Rome.palette.wood_weathered).toArray(), CLOSED = [0, 1, 0.8, 0.45, 0, 0.7, 0.6]; // how much of an opening is wood, by its closing
  const GRADES = Object.values(Rome.schema.GRADES).map((g) => g.color).concat(Rome.schema.UNGRADED_COLOR).map((c) => new THREE.Color(c).toArray()); // 1 to 4 for A to D and 5 for none given, as `sure` below
  const layers = Rome.data.get('textures').layers.map((l) => l.name);
  const GRAVEL = layers.indexOf('gravel'), SMALL = layers.indexOf('basalt_small'), DIRT = layers.indexOf('dirt');
  const PAVING = new THREE.Color(Rome.palette.lane_basalt).toArray(), MARK = Rome.shoplife.MARK, { PAINTABLE, LANE_GROUND } = Rome.schema;

  const base64 = (b) => {
    let text = '';
    for (let i = 0; i < b.length; i += 0x7ffe) text += btoa(String.fromCharCode.apply(null, b.subarray(i, i + 0x7ffe))); // whole threes, so the pieces join
    return text;
  };
  class Block {
    constructor() { this.list = []; this.size = 0; }
    put(bytes) { const at = this.size; this.list.push(bytes); this.size += bytes.length; return at; }
    text() { return this.list.map(base64).join('|'); }
  }

  // ---- the highest surface over squares of `cell` m, and the landmark it belongs to ----
  const B = plan.config.bounds, MAP = { x0: B.minX, z0: B.minZ, cell: 2, step: 0.6, W: Math.ceil((B.maxX - B.minX) / 2), H: Math.ceil((B.maxZ - B.minZ) / 2) };
  const high = new Float32Array(MAP.W * MAP.H).fill(-1e9), whose = new Uint8Array(MAP.W * MAP.H), paint = new Uint8Array(MAP.W * MAP.H * 3), sure = new Uint8Array(MAP.W * MAP.H), sorts = new Uint8Array(MAP.W * MAP.H); // `paint`: its colour, as the root; `sure`: its grade; `sorts`: of a house, its number in `houses`
  const landmarks = plan.records('landmarks').filter((r) => r.name), numbers = new Map(landmarks.map((r, i) => [r.id, i + 1]));
  if (landmarks.length > 255) throw new Error('more landmarks than a byte can number');
  const houses = [null]; // the kinds of ordinary buildings that something is written about: [title, record of data/history.js]
  const sorted = new Map(); // id of a building -> its number there, 0 for none
  function sortOf(id) {
    if (!sorted.has(id)) {
      const rec = plan.get('blocks', id), told = Rome.blockfill.historyOf(rec);
      let n = told ? houses.findIndex((h) => h && h[0] === rec.title) : 0;
      if (n < 0) n = houses.push([rec.title, told]) - 1;
      sorted.set(id, n);
    }
    return sorted.get(id);
  }
  /** Calls `put(k, y)` for the squares whose middle lies under or over the triangle at p[at]. */
  function raster(p, at, put) {
    const ax = p[at], ay = p[at + 1], az = p[at + 2], bx = p[at + 3], by = p[at + 4], bz = p[at + 5], cx = p[at + 6], cy = p[at + 7], cz = p[at + 8];
    const d = (bx - ax) * (cz - az) - (cx - ax) * (bz - az);
    if (Math.abs(d) < 1e-6) return; // upright: seen from above it is a line
    const c = MAP.cell, i0 = Math.max(0, Math.ceil((Math.min(ax, bx, cx) - MAP.x0) / c - 0.5)), i1 = Math.min(MAP.W - 1, Math.floor((Math.max(ax, bx, cx) - MAP.x0) / c - 0.5));
    const j0 = Math.max(0, Math.ceil((Math.min(az, bz, cz) - MAP.z0) / c - 0.5)), j1 = Math.min(MAP.H - 1, Math.floor((Math.max(az, bz, cz) - MAP.z0) / c - 0.5));
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const x = MAP.x0 + (i + 0.5) * c, z = MAP.z0 + (j + 0.5) * c;
        const u = ((x - ax) * (cz - az) - (cx - ax) * (z - az)) / d, v = ((bx - ax) * (z - az) - (x - ax) * (bz - az)) / d;
        if (u >= -1e-4 && v >= -1e-4 && u + v <= 1.0001) put(j * MAP.W + i, ay + u * (by - ay) + v * (cy - ay));
      }
    }
  }
  const root = (v) => Math.round(Math.sqrt(v) * 255);
  /** Keeps what is highest: of landmark `n` (0 for none), in the colour (r, g, b), 0 to 1, of grade `q`, and of the sort `s` of ordinary buildings. */
  const top = (n, r, g, b, q, s) => (k, y) => { if (y > high[k]) { high[k] = y; whose[k] = n; sorts[k] = s || 0; sure[k] = q || 0; paint[k * 3] = root(r); paint[k * 3 + 1] = root(g); paint[k * 3 + 2] = root(b); } };

  /** The grade of each triangle of a mesh of the game, 0 for what has none: from the runs of colours that the evidence overlay (G) shows. */
  function gradesOf(mesh, count) {
    const out = new Uint8Array(count), colors = mesh.userData.colors, runs = (colors && colors._runs) || [];
    for (let i = 0; i < runs.length; i += 2) out.fill(1 + GRADES.findIndex((g) => g.every((v, k) => Math.abs(v - runs[i + 1][k]) < 1e-3)), runs[i], i + 2 < runs.length ? runs[i + 2] : count);
    return out;
  }

  // ---- triangles as bytes ----
  const round = (v) => +v.toFixed(3);
  /** Column `k` of `list`, `width` numbers a row, as steps from the row before: the low bytes, then the high ones. */
  function steps(list, n, width, k, out, at) {
    for (let i = 0, last = 0; i < n; i++) { const v = list[i * width + k], d = (v - last) & 65535; last = v; out[at + i] = d & 255; out[at + n + i] = d >> 8; }
  }
  /** Corners used by triangles in the order they were made: each as the steps back from the newest corner. */
  function indexBytes(index) {
    const m = index.length, out = new Uint8Array(m * 3);
    for (let i = 0, next = 0; i < m; i++) { const d = next - index[i]; if (!d) next++; out[i] = d & 255; out[m + i] = (d >> 8) & 255; out[2 * m + i] = d >> 16; }
    return out;
  }
  /** `n` rows of bytes in the columns `cols`: for each how many different rows back it was used last, or 255 and the row itself after all of those. */
  function recent(n, cols) {
    const list = [], out = new Uint8Array(n), fresh = [];
    for (let i = 0; i < n; i++) {
      let key = 0;
      for (const c of cols) key = key * 256 + c[i];
      const at = list.indexOf(key);
      if (at >= 0) { out[i] = at; list.splice(at, 1); } else { out[i] = 255; fresh.push(i); if (list.length === 255) list.pop(); }
      list.unshift(key);
    }
    return { bytes: [out, ...cols.map((c) => Uint8Array.from(fresh, (i) => c[i]))], fresh: fresh.length };
  }
  const AGO = 40; // corners back where one that stands over or under this one, or as high, is looked for
  /** Numbers of `n` corners in the columns `cols`: how many corners back they were the same, or 0 and the way there from the corner before. */
  function again(n, cols) {
    const out = new Uint8Array(n), fresh = [];
    for (let i = 0; i < n; i++) {
      let j = 1;
      while (j <= AGO && j <= i && !cols.every((c) => c[i] === c[i - j])) j++;
      if (j <= AGO && j <= i) out[i] = j; else fresh.push(i);
    }
    const way = (c) => fresh.map((i) => { const d = (c[i] - (i ? c[i - 1] : 0)) & 65535; return ((d << 1) ^ (d & 32768 ? 65535 : 0)) & 65535; }); // small ways either side as small numbers
    return { bytes: [out, ...cols.flatMap((c) => { const w = way(c); return [Uint8Array.from(w, (v) => v & 255), Uint8Array.from(w, (v) => v >> 8)]; })], fresh: fresh.length };
  }

  /** The box of the meshes and the step their corners are kept in, as { min, max, s }. */
  function frame(meshes, grain) {
    const min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9];
    for (const { pos, n } of meshes) for (let i = 0; i < n * 3; i++) { const k = i % 3, v = pos[i]; if (v < min[k]) min[k] = v; if (v > max[k]) max[k] = v; }
    const s = [0, 1, 2].map((k) => Math.max(grain[k % 2], (max[k] - min[k]) / 65500));
    for (let k = 0; k < 3; k++) min[k] = Math.floor(min[k] / s[k]) * s[k]; // on one grid for all, so that neighbours fit
    return { min, max, s };
  }
  /** Two hashes of a triangle as one number, to know it again. */
  function known(p, at) {
    let a = 17, b = 91;
    for (let k = 0; k < 9; k++) { const v = Math.round(p[at + k] * 200); a = Math.imul(a ^ v, 0x9e3779b1); a ^= a >>> 15; b = Math.imul(b + v, 0x85ebca6b); b ^= b >>> 13; }
    return (a >>> 0) * 2097152 + (b >>> 11);
  }

  /** Meshes ({ pos, col, tex, nor, n, solid, sure }) as one: corners of 12 bytes, and a normal, a grade and a bit (solid or not) for each triangle. */
  function pack(block, meshes, level) {
    const { min, max, s } = frame(meshes, GRAIN[level]), shades = SHADES[level];
    const P = [], C = [], index = [], normals = [], grade = [], hard = [], rest = [];
    let count = 0;
    for (const { pos, col, tex, nor, n, solid, sure: graded } of meshes) {
      // What is solid is nearly all of it drawn too, so it is told by bits, and the few others by themselves.
      const loose = new Map(), at = new Uint32Array(n), first = count;
      if (solid) for (let i = 0; i < solid.length; i += 9) loose.set(known(solid, i), i);
      for (let i = 0; i < n; i++) {
        const l = tex[i * 3 + 2], plain = l < -0.5, share = plain ? 0 : (l - Math.floor(l + 1e-4)) * 16;
        let layer = plain ? PLAIN : Math.floor(l + 1e-4), mark = plain ? 0 : Math.floor(share + 0.5), open = col[i * 4 + 3] / 65535;
        let r = col[i * 4] / 65535, g = col[i * 4 + 1] / 65535, b = col[i * 4 + 2] / 65535;
        if (!plain && Math.abs(share - LANE_GROUND) < 0.03) { // a lane carries how well it is paved in place of the occlusion
          const t = Math.floor(i / 3) * 12, paved = (col[t + 3] + col[t + 7] + col[t + 11]) / 65535 / 3, w = Math.min(1, Math.max(0, (open - 0.25) / 0.5));
          r = r * (1 - w) + PAVING[0] * w; g = g * (1 - w) + PAVING[1] * w; b = b * (1 - w) + PAVING[2] * w;
          layer = paved > 0.5 ? SMALL : DIRT;
          open = 1;
          mark = 0;
        } else if (!plain && Math.abs(share - PAINTABLE) < 0.03) mark = PAINTED;
        if (layer === GRAVEL) open = 1; // it says how worn the gravel is
        const hole = l < -1.5 ? Math.round(-2 - l) : -1; // the code of an opening
        if (hole >= 0) {
          const closing = (hole >> 6) & 7, w = CLOSED[closing] || 0, k = 0.6 + 0.012 * (hole & 63);
          r = r * (1 - w) + WOOD[0] * w * k; g = g * (1 - w) + WOOD[1] * w * k; b = b * (1 - w) + WOOD[2] * w * k;
          mark = OPENING;
        }
        const c0 = root(r), c1 = root(g), c2 = root(b); // the root, as a byte is too coarse for dark colours
        const c3 = hole >= 0 ? ((hole >> 6) & 7) * 32 + ((hole & 63) >> 1) : Math.round((Math.round(open * shades) / shades) * 255);
        const x = Math.round((pos[i * 3] - min[0]) / s[0]), y = Math.round((pos[i * 3 + 1] - min[1]) / s[1]), z = Math.round((pos[i * 3 + 2] - min[2]) / s[2]);
        let v = count - 1;
        for (const last = Math.max(first, count - BACK); v >= last; v--) {
          const p = v * 3, c = v * 6;
          if (P[p] === x && P[p + 2] === z && P[p + 1] === y && C[c] === c0 && C[c + 1] === c1 && C[c + 2] === c2 && C[c + 3] === c3 && C[c + 4] === layer && C[c + 5] === mark) break;
          if (v === last) { v = -1; break; }
        }
        if (v < first) { v = count++; P.push(x, y, z); C.push(c0, c1, c2, c3, layer, mark); }
        at[i] = v;
      }
      for (let i = 0; i < n; i += 3) {
        const l = tex[i * 3 + 2], mark = l < -0.5 ? 0 : Math.floor((l - Math.floor(l + 1e-4)) * 16 + 0.5);
        if (mark >= MARK.flame && mark < MARK.flame + 4) continue; // by day the lamps are out and the shutters up
        const a = at[i], b = at[i + 1], c = at[i + 2];
        if (a === b || b === c || a === c) continue;
        index.push(a, b, c);
        if (solid) { const k = known(pos, i * 3); hard.push(loose.delete(k) ? 1 : 0); } else hard.push(0);
        for (let k = 0; k < 3; k++) normals.push(Math.round((nor[i * 4 + k] / 32767) * 127) & 255);
        grade.push(graded ? graded[i / 3] : 0);
      }
      for (const i of loose.values()) for (let k = 0; k < 9; k++) rest.push(Math.max(0, Math.min(65535, Math.round((solid[i + k] - min[k % 3]) / s[k % 3]))));
    }
    // A corner can have been made for a triangle that was then left out: only those in use are kept, in the order of use.
    const now = new Int32Array(count).fill(-1), kept = [];
    for (let i = 0; i < index.length; i++) { const v = index[i]; if (now[v] < 0) { now[v] = kept.length; kept.push(v); } index[i] = now[v]; }
    const N = kept.length, m = index.length, t = m / 3, corner = (list, width, k) => Uint16Array.from(kept, (v) => list[v * width + k]);
    const flat = again(N, [corner(P, 3, 0), corner(P, 3, 2)]), up = again(N, [corner(P, 3, 1)]), hue = recent(N, [0, 1, 2, 4, 5].map((k) => corner(C, 6, k)));
    const face = recent(t, [0, 1, 2].map((k) => Uint8Array.from({ length: t }, (_, i) => normals[i * 3 + k])).concat(Uint8Array.from(grade)));
    const all = (list) => { const at = block.size; for (const b of list) block.put(b); return at; };
    const head = {
      n: N, m, min: min.map(round), max: max.map(round), s: s.map((v) => +v.toFixed(6)), i: block.put(indexBytes(index)),
      x: [all(flat.bytes), flat.fresh], y: [all(up.bytes), up.fresh], c: [all(hue.bytes), hue.fresh], o: block.put(Uint8Array.from(corner(C, 6, 3))), f: [all(face.bytes), face.fresh],
    };
    if (level === 'near') {
      const hb = new Uint8Array(Math.ceil(t / 8)), rn = rest.length / 3, rb = new Uint8Array(rn * 6);
      hard.forEach((h, i) => { if (h) hb[i >> 3] |= 1 << (i & 7); });
      for (let k = 0; k < 3; k++) steps(rest, rn, 3, k, rb, k * 2 * rn);
      Object.assign(head, { h: block.put(hb), r: block.put(rb), rn });
    }
    return head;
  }

  /** A piece of the bare ground: each corner once, with its own normal. */
  function packGround(mesh) {
    const block = new Block(), at = mesh.geometry.getAttribute('position'), nor = mesh.geometry.getAttribute('normal'), I = mesh.geometry.index, n = I ? I.count : at.count;
    const { min, max, s } = frame([{ pos: at.array, n: at.count }], [0.02, 0.01]), seen = new Map(), P = [], N = [], index = [];
    for (let i = 0; i < n; i++) {
      const j = I ? I.getX(i) : i, q = [at.getX(j), at.getY(j), at.getZ(j)].map((v, k) => Math.round((v - min[k]) / s[k])), key = q.join();
      let v = seen.get(key);
      if (v === undefined) { seen.set(key, (v = seen.size)); P.push(...q); N.push(...[nor.getX(j), nor.getY(j), nor.getZ(j)].map((w) => Math.round(w * 127) & 255)); }
      index.push(v);
    }
    const count = seen.size, pb = new Uint8Array(count * 6), nb = new Uint8Array(count * 3);
    for (let k = 0; k < 3; k++) { steps(P, count, 3, k, pb, k * 2 * count); for (let i = 0; i < count; i++) nb[k * count + i] = N[i * 3 + k]; }
    return { head: { n: count, m: index.length, min: min.map(round), max: max.map(round), s: s.map((v) => +v.toFixed(6)), p: block.put(pb), g: block.put(nb), i: block.put(indexBytes(index)) }, text: block.text() };
  }

  const tiles = new Map();
  for (const chunk of plan.chunks.values()) {
    const key = Math.floor(chunk.col / SIDE) + ',' + Math.floor(chunk.row / SIDE);
    if (!tiles.has(key)) tiles.set(key, []);
    tiles.get(key).push(chunk);
  }

  // ---- what lives in a tile: the people, and where water runs, smoke rises and work is heard ----
  const WALK = 75, NODES = 26; // s that a person is followed, and the most places kept of the way
  const FINE = 0.04; // m: how finely their places are kept
  const HEARD = new Set(['shop', 'site', 'latrine', 'coop', 'beast']); // the spots that ecs/systems/audio.js asks for
  const SMOKES = 9; // plumes of a chunk
  const fed = Rome.emitters.supplyOf(plan), footing = new Rome.Footing(plan, game.terrain, game.collision), short = (v) => (typeof v === 'number' ? +v.toFixed(2) : v);
  Rome.crowdgen.useFooting(footing);
  Rome.crowdgen.prepare(plan, game.terrain);
  if (Rome.errands) Rome.errands.offer = () => null; // on their way, and nowhere else

  /** The way of `person` as places [x, y, z, s they stay, which way they look then]: the page lets them walk it to and fro. */
  function wayOf(person) {
    const way = [];
    let r = person.start(0);
    way.push([r.seg[0], r.seg[1], r.seg[2], 0, 0]);
    for (let n = 0; n < 200 && way.length < NODES; n++) {
      const g = r.seg, last = way[way.length - 1];
      if (g[7] > 0) way.push([g[4], g[5], g[6], 0, 0]);
      else { last[3] = Math.min(120, last[3] + r.at - g[3]); last[4] = Math.atan2(g[4] - g[0], g[6] - g[2]); }
      if (r.at > WALK) break;
      r = person.next(r.at);
    }
    return way;
  }

  /** Where a text stands and what it says in English: its upper and lower edge, the way it faces, the height of a letter (m). */
  const read = (en, F) => ({ en, top: F.top.map((p) => p.map(short)), low: F.bottom.map((p) => p.map(short)), out: F.out.map(short), letter: +F.letter.toFixed(3) });
  /** The inscriptions of the monuments: their letters are part of the city, so only the words are kept. */
  function carved() {
    const out = [];
    for (const rec of plan.records('decor')) {
      const host = rec.translation && Rome.decor.host(plan, rec.landmarkId);
      if (!host) continue;
      const h = ((host.headingDeg || 0) * Math.PI) / 180, c = Math.cos(h), s = Math.sin(h), [px, pz] = host.position, al = (rec.x0 + rec.x1) / 2, up = (rec.y0 + rec.y1) / 2, tan = Math.tan(((rec.tilt || 0) * Math.PI) / 180);
      for (const k of rec.face === 'back' ? [1] : rec.face === 'both' ? [-1, 1] : [-1]) {
        const n = (k < 0 ? rec.z : Number.isFinite(rec.zBack) ? rec.zBack : -rec.z) - k * (up - rec.y0) * tan, lx = rec.axis === 'x' ? n : al, lz = rec.axis === 'x' ? al : n;
        const F = Rome.decor.fieldOf(rec.id, px + lx * c - lz * s, game.terrain.heightAt(px, pz) + up, pz + lx * s + lz * c);
        if (F) out.push(read(rec.translation, F));
      }
    }
    return out;
  }

  const KINDS = Object.keys(Rome.livedin.KINDS);
  /** `chunks` with their meshes, built in full and still loaded. */
  function living(chunks, meshes) {
    const block = new Block(), rows = [], places = [], here = plan.chunkCentre(chunks[0].col, chunks[0].row), o = [Math.round(here[0]), Math.round(game.terrain.heightAt(here[0], here[1])), Math.round(here[1])], parts = [];
    const near = (v) => Math.max(-32768, Math.min(32767, Math.round(v / FINE)));
    chunks.forEach((chunk, i) => {
      const data = meshes[i] ? meshes[i].userData : {}, c = plan.chunkCentre(chunk.col, chunk.row), region = Rome.regions.of(plan).at(c[0], c[1]), smokes = [];
      const inside = chunk.landmarks.map((l) => rooms.get(l.id)).filter(Boolean).map((m) => m.userData), of = (key) => (data[key] || []).concat(...inside.map((d) => d[key] || []));
      const things = Rome.livedin.things(data.nooks || []).map((t) => [KINDS.indexOf(t.kind), ...[t.x, t.y, t.z, Math.atan2(t.ox, t.oz), t.sx, t.sy, ...t.roll].map((v) => Math.round(v * 100))]);
      const emit = of('emitters').filter((e) => e.t !== 'air').filter((e) => (e.t === 'smoke' ? smokes.push(e) && false : e.t === 'lamp' || (e.t !== 'drip' && fed(e.x, e.y, e.z))));
      smokes.sort((a, b) => b.s - a.s);
      const all = emit.concat(smokes.slice(0, SMOKES)).map((e) => { const out = {}; for (const k in e) if (typeof e[k] !== 'object') out[k] = short(e[k]); return out; });
      const spots = (data.spots || []).filter((s) => HEARD.has(s.t)).map((s) => [s.t, s.kind || '', short(s.x), short(s.y), short(s.z), short(s.dx || 0), short(s.dz || 0), s.late ? 1 : 0]);
      const texts = of('texts').map((t) => { const e = Object.assign({}, t.entry), out = { entry: e }; if (t.u) out.u = +t.u.toFixed(5); delete e.rows; for (const k in t) if (k !== 'entry' && k !== 'u') out[k] = short(t[k]); return out; });
      const shrines = (data.spots || []).filter((q) => q.t === 'shrine').map((q) => { const kind = ['statues', 'fills'].find((v) => Rome.compita.fieldOf(v, q.x, q.z)); return kind && read(Rome.compita.at(kind, q.x, q.z).translation, Rome.compita.fieldOf(kind, q.x, q.z)); }).filter(Boolean);
      parts.push({ key: chunk.key, texts, shrines, at: c.map(Math.round), emit: all, spots, doors: (data.doors || []).map(slimDoor), things, quarter: Rome.quarters.at(plan, c[0], c[1]).id, density: (region && region.density) || 'medium' });
      for (const p of Rome.crowdgen.forChunk(plan, game.terrain, chunk)) {
        const way = wayOf(p), dress = Rome.wardrobe.dressOf(p.look, p.misc, p.dress), lit = p.lantern === 'torch' ? 2 : p.lantern ? 1 : 0;
        rows.push([p.look[0], p.look[1] + 1, p.look[2], p.look[3] * 200, p.misc[1], p.misc[2] + 2, p.misc[3], dress[0], dress[1], dress[2], dress[3] & 255, dress[3] >> 8, p.rank === undefined ? 255 : Math.min(254, p.rank * 254), lit, (p.speed || 1.2) * 100, way.length].map((v) => Math.max(0, Math.min(255, Math.round(v)))));
        let last = o.map((v) => near(0 * v));
        for (const [x, y, z, stay, look] of way) {
          const q = [near(x - o[0]), near(y - o[1]), near(z - o[2])];
          places.push([q[0] - last[0], q[1] - last[1], q[2] - last[2], Math.min(255, Math.ceil(stay * 2)), Math.round((look / 6.2832 + 1) * 256) & 255]);
          last = q;
        }
      }
    });
    const n = rows.length, m = places.length, columns = (list, k, wide) => { // the low bytes, then the high ones
      const out = new Uint8Array(list.length * (wide ? 2 : 1));
      list.forEach((r, i) => { out[i] = r[k] & 255; if (wide) out[list.length + i] = (r[k] >> 8) & 255; });
      return out;
    };
    const who = block.size;
    for (let k = 0; k < 16; k++) block.put(columns(rows, k));
    const way = block.size;
    for (let k = 0; k < 5; k++) block.put(columns(places, k, k < 3));
    return { head: { life: 1, o, n, m, who, way, parts }, text: block.text() };
  }

  /** A mesh as the game's MeshBuilder makes them, as `pack` wants it. */
  function built(mesh, solid) {
    const G = mesh.geometry, at = G.getAttribute('position');
    return { pos: at.array, n: at.count, col: G.getAttribute('color').data.array, tex: G.getAttribute('aTex').array, nor: G.getAttribute('normal').data.array, solid: solid || null, sure: gradesOf(mesh, at.count / 3) };
  }

  /** What the game draws in the place of a chunk, but not with it: the awning of the Colosseum, seen from both sides, and the fences. */
  function apart(chunk, level) {
    const out = [];
    for (const rec of chunk.landmarks) {
      if (!Rome.velarium.specOf(rec)) continue;
      const cloth = plainly(new THREE.Mesh(Rome.velarium.geometry(rec, game.terrain, level === 'near' ? 'near' : 'far')), null, -1), n = cloth.n, both = { n: n * 2 };
      for (const [key, per] of [['pos', 3], ['col', 4], ['tex', 3], ['nor', 4]]) {
        const a = cloth[key], b = (both[key] = new a.constructor(a.length * 2));
        b.set(a);
        for (let i = 0; i < n; i++) for (let k = 0; k < per; k++) b[(n + i) * per + k] = a[(i - (i % 3) + 2 - (i % 3)) * per + k] * (key === 'nor' ? -1 : 1);
      }
      out.push(both);
    }
    const cell = level === 'near' && game.fences && game.fences.cells.get(chunk.key), parts = cell ? cell.parts.filter((p) => p.pieces.length) : [];
    if (parts.length) {
      const mb = new Rome.massing.MeshBuilder();
      for (const p of parts) for (const q of p.pieces) q.draw(mb);
      out.push(built(mb.build(null, true), Float32Array.from(cell.parts.flatMap((p) => p.solids).flatMap((q) => Array.from(q.tris)))));
    }
    return out;
  }

  // ---- the rooms that are furnished: a piece of its own for each building, brought in when one comes near (world/interiors.js) ----
  const furnished = landmarks.filter((r) => Rome.interiors.has(r.modelId) && plan.builtRecord(r)), rooms = new Map();
  /** The mesh of the furniture of landmark `rec`, made once. */
  async function roomOf(rec) {
    if (rooms.has(rec.id)) return rooms.get(rec.id);
    while (!Rome.interiors.data(rec.modelId)) await new Promise((go) => setTimeout(go, 20));
    const mesh = Rome.interiors.mesh(rec, game.terrain, null);
    rooms.set(rec.id, mesh);
    return mesh;
  }
  async function room(id) {
    const mesh = await roomOf(plan.get('landmarks', id)), block = new Block(), head = pack(block, [built(mesh, mesh.userData.collision)], 'near');
    return { head, text: block.text() };
  }

  // ---- things that stand in many places, or move: one shape for all of a kind, and where they are ----
  /** Shapes ({ key, geometry, hard, box }) as meshes of one block. */
  function shapes(block, list) {
    return list.map(({ key, geometry, hard, box }) => {
      const head = pack(block, [built({ geometry, userData: {} })], 'shape');
      if (box) head.box = Object.values(box).map(round); // x0, x1, y0, y1, z0, z1
      if (hard) head.hard = [block.put(new Uint8Array(Float32Array.from(hard).buffer)), hard.length];
      return [key, head];
    });
  }
  const kindOf = (rec) => { const k = game.props._kind(rec); return k && { key: k.key, geometry: k.shape.geometry, hard: k.shape.hard, box: k.shape.box }; };
  const once = (list) => [...new Map(list.filter(Boolean).map((k) => [k.key, k])).values()];

  /** The props set down by hand (render/props.js), the leaves of all doors (render/doors.js) and the things at the windows (render/livedin.js). `doors`: those of the houses. */
  async function props(doors) {
    const people = {}; // who is in the rooms (world/bathers.js), by model
    for (const id of new Set(plan.records('landmarks').map((r) => r.modelId))) {
      if (!Rome.interiors.has(id) && !Rome.interiors.peopled(id)) continue;
      let raw;
      while (!(raw = Rome.interiors.data(id))) await new Promise((go) => setTimeout(go, 20));
      if (raw.people) people[id] = raw.people;
    }
    const block = new Block(), kept = ['type', 'position', 'headingDeg', 'scale', 'lift', 'look', 'burns', 'drop', 'within'], recs = [...game.props.entries.keys()];
    const own = plan.records('landmarks').flatMap((r) => (Rome.doors.MODELS[r.modelId] && plan.builtRecord(r) ? Rome.doors.ofLandmark(r, game.terrain) : []));
    const field = new Rome.DoorField(game.render, { world: { destroy() {} }, doorField: () => 1 });
    field.show(own.concat(doors).map((d) => ({ d, open: 0 })));
    const things = Object.entries(Rome.livedin.KINDS).map(([key, kind]) => { const mb = new Rome.massing.MeshBuilder(), s = new Rome.propkit.Shaper(mb); s.floor = -1e9; kind.draw(s); return { key, geometry: mb.build(null, true).geometry }; });
    const head = {
      shapes: 1, kinds: shapes(block, once(recs.map(kindOf))), leaves: shapes(block, [...field.shapes].map(([key, k]) => ({ key, geometry: k.geometry }))), things: shapes(block, things),
      people, props: recs.map((r) => { const out = {}; for (const k of kept) if (r[k] !== undefined) out[k] = Array.isArray(r[k]) ? r[k].map(round) : r[k]; return out; }), doors: own.map(slimDoor),
    };
    return { head, text: block.text() };
  }
  const slimDoor = (d) => { const out = {}; for (const k in d) if (typeof d[k] !== 'object') out[k] = typeof d[k] === 'number' ? +d[k].toFixed(3) : d[k]; return out; };

  /** What the guided tours show that the city has not (src/tours/): their props, and the monuments they light up. */
  async function tours() {
    for (const src of ['data/city/tours.js', 'src/tours/model.js']) await new Promise((res, rej) => document.head.append(Object.assign(document.createElement('script'), { src, onload: res, onerror: rej })));
    const block = new Block(), all = Rome.data.get('tours').map(Rome.tours.model.clean), items = (track) => all.flatMap((t) => t.items.filter((i) => i.track === track));
    const there = new Set([...game.props.entries.values()].map((e) => e.kind.key)), glow = [];
    for (const id of new Set(items('glow').map((i) => i.on))) {
      const rec = plan.get('landmarks', id), model = rec && Rome.models.get(rec.modelId);
      if (!model || !model.L0 || rec.drape) continue;
      const pos = Float32Array.from(model.L0.filter((p) => !p.room).flatMap((p) => Array.from(p.indices, (v) => [p.positions[v * 3], p.positions[v * 3 + 1], p.positions[v * 3 + 2]]).flat())), n = pos.length / 3;
      glow.push([id, pack(block, [{ pos, n, col: new Uint16Array(n * 4).fill(65535), tex: new Float32Array(n * 3).fill(-1), nor: new Int16Array(n * 4) }], 'mid')]);
    }
    return { head: { shapes: 1, kinds: shapes(block, once(items('props').map(kindOf)).filter((k) => !there.has(k.key))), glow }, text: block.text() };
  }

  /** One tile at one level as { head, text }, or null if nothing stands there; in full also `life`. */
  async function tile(key, level) {
    const block = new Block(), meshes = [], chunks = tiles.get(key), drawnHere = [];
    if (level === 'near') for (const chunk of chunks) for (const rec of chunk.landmarks) if (furnished.includes(rec)) await roomOf(rec); // their lamps and texts go with the tile
    for (const chunk of chunks) {
      streaming.build(chunk, level);
      const id = streaming.loaded.get(chunk.key), drawn = game.world.get(id, 'Renderable'), mesh = drawn && drawn.object, at = mesh && mesh.geometry && mesh.geometry.getAttribute('position');
      drawnHere.push(mesh);
      if (at && at.count) {
        const G = mesh.geometry, pos = at.array, n = at.count, col = G.getAttribute('color').data.array, graded = gradesOf(mesh, n / 3);
        if (level === 'near') {
          const owners = mesh.userData.owners || [];
          for (let t = 0, o = 0; t < n / 3; t++) {
            while (o + 1 < owners.length && owners[o + 1].from <= t) o++;
            const { kind, id } = owners[o] || {};
            raster(pos, t * 9, top((kind === 'landmarks' && numbers.get(id)) || 0, col[t * 12] / 65535, col[t * 12 + 1] / 65535, col[t * 12 + 2] / 65535, graded[t], kind === 'blocks' ? sortOf(id) : 0));
          }
        }
        meshes.push({ pos, n, col, tex: G.getAttribute('aTex').array, nor: G.getAttribute('normal').data.array, solid: level === 'near' ? mesh.userData.collision : null, sure: graded });
      }
      for (const m of apart(chunk, level)) meshes.push(m);
    }
    const head = meshes.length ? pack(block, meshes, level) : null, life = level === 'near' ? living(chunks, drawnHere) : null;
    for (const chunk of chunks) {
      streaming.factories.unloadChunk(streaming.loaded.get(chunk.key));
      streaming.loaded.delete(chunk.key);
      streaming.levels.delete(chunk.key);
    }
    const some = life && (life.head.n || life.head.parts.some((p) => p.emit.length || p.spots.length || p.doors.length || p.texts.length || p.things.length)) ? life : null;
    return head && head.m ? { head, text: block.text(), life: some } : some ? { life: some } : null;
  }

  /** A mesh of the scene, with colours in floats or none, as `pack` wants it. */
  function plainly(mesh, colour, layer) {
    const G = mesh.geometry, of = (n) => G.getAttribute(n), at = of('position'), I = G.index, n = I ? I.count : at.count;
    const pos = new Float32Array(n * 3), col = new Uint16Array(n * 4).fill(65535), tex = new Float32Array(n * 3).fill(layer), nor = new Int16Array(n * 4);
    for (let i = 0; i < n; i++) {
      const j = I ? I.getX(i) : i, c = colour || [of('color').getX(j), of('color').getY(j), of('color').getZ(j)];
      for (let k = 0; k < 3; k++) { pos[i * 3 + k] = at.getComponent(j, k); col[i * 4 + k] = Math.round(Math.min(1, c[k]) * 65535); nor[i * 4 + k] = Math.round(of('normal').getComponent(j, k) * 32767); }
      if (layer === undefined) tex[i * 3 + 2] = of('aTex').getZ(j);
      if (!colour && of('aAo')) col[i * 4 + 3] = Math.round(of('aAo').getX(j) * 65535);
    }
    return { pos, col, tex, nor, n };
  }

  // ---- the map: the game's own drawing (src/map/), as a picture ----
  const PICTURE = 1.6; // m a pixel
  async function mapPicture() {
    for (const name of ['places', 'areas', 'roofs', 'ground']) { // the game too loads them only for the map
      await new Promise((res, rej) => document.head.append(Object.assign(document.createElement('script'), { src: 'src/map/' + name + '.js', onload: res, onerror: rej })));
    }
    const atlas = Rome.atlas, sights = atlas.sights(plan), ground = new atlas.Ground(plan, game.terrain), canvas = document.createElement('canvas');
    ground.read(atlas.areas(plan));
    while (atlas.roofs.work(sights.concat(atlas.surrounds(plan)), 1000) || ground.work(1000));
    canvas.width = Math.round((B.maxX - B.minX) / PICTURE);
    canvas.height = Math.round((B.maxZ - B.minZ) / PICTURE);
    ground.draw(canvas, { x: (B.minX + B.maxX) / 2, z: (B.minZ + B.maxZ) / 2, scale: 1 / PICTURE }, 1, atlas.surrounds(plan).concat(sights), { areas: false, houses: true });
    const bytes = atob(canvas.toDataURL('image/jpeg', 0.8).split(',')[1]);
    const places = sights.filter((p) => p.kind === 'landmarks' && p.rec.modelId).map((p) => [numbers.get(p.rec.id), ...p.pos.map(Math.round), Math.round(Math.max(...p.half)), Math.round(p.weight)]);
    return { places, bytes: Uint8Array.from(bytes, (c) => c.charCodeAt(0)) };
  }

  /** The heights of the ground in and round the map, coarsely, for the open country that joins it there (render/country.js): two digits to the base 36 each, in steps of 0.1 m. */
  function terrain() {
    const past = Rome.country.settings.join[1] + 200, x0 = B.minX - past, z0 = B.minZ - past, cell = 80, cols = Math.ceil((B.maxX + past - x0) / cell) + 1, rows = Math.ceil((B.maxZ + past - z0) / cell) + 1;
    let heights = '';
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) heights += Math.max(0, Math.min(1295, Math.round(game.terrain.heightAt(x0 + i * cell, z0 + j * cell) * 10))).toString(36).padStart(2, '0');
    return { x0, z0, cell, cols, rows, heights };
  }

  /** The height field of the game itself (world/terrain.js), in centimetres: what the page asks for the height of the bare ground. */
  function field(block) {
    const F = game.terrain.field, n = F.cols * F.rows, bytes = new Uint8Array(n * 2);
    for (let i = 0; i < n; i++) { // as steps along the rows, the low bytes and then the high ones
      const v = Math.round(F.heights[i] * 100), d = (v - (i % F.cols ? Math.round(F.heights[i - 1] * 100) : 0)) & 65535;
      bytes[i] = d & 255;
      bytes[n + i] = d >> 8;
    }
    return { at: block.put(bytes), x: F.originX, z: F.originZ, cell: F.cellSize, cols: F.cols, rows: F.rows };
  }

  /** What the page needs before all else. The heights are added by pack.js, which has them from every browser. */
  async function shared() {
    const block = new Block(), render = game.render, ground = [], water = [], beyond = [];
    let ring = -1; // which of `beyond` is the ground
    const types = [null].concat(Rome.schema.GROUND_TYPES.map((t) => [t.key || 'ground', new THREE.Color(Rome.palette[t.key || 'ground']).toArray().map(round)]));
    const laid = window.laidGround, cells = new Uint8Array(MAP.W * MAP.H), rut = types.findIndex((t) => t && t[0] === 'path_worn');
    for (let j = 0; j < MAP.H; j++) {
      for (let i = 0; i < MAP.W; i++) {
        const x = MAP.x0 + i * 2 + 1, z = MAP.z0 + j * 2 + 1, a = laid ? Math.floor((x - laid.x0) / 2) : -1, b = laid ? Math.floor((z - laid.z0) / 2) : -1;
        const under = a >= 0 && b >= 0 && a < laid.cols && b < laid.rows ? laid.data[b * laid.cols + a] & (Rome.textures.COVER_ALONE - 1) : 0;
        cells[j * MAP.W + i] = (plan.paint && plan.paint.at(x, z)) || under;
      }
    }
    const colour = (key) => new THREE.Color(Rome.palette[key]).toArray(), wet = layers.indexOf('water');
    for (const o of render.scene.children) {
      const at = o.geometry && o.geometry.getAttribute('position');
      if (!at) continue;
      if (o.material === render.groundMaterial) {
        const { pos, n } = plainly(o, [0, 0, 0], -1);
        for (let i = 0; i < n * 3; i += 9) raster(pos, i, top(0, 0, 0, 0));
        ground.push(packGround(o));
      } else if (o.material === render.trackMaterial) { // the ruts of country roads: worn earth in the squares under them
        const { pos, n } = plainly(o, [0, 0, 0], -1), T = o.geometry.getAttribute('aTex');
        for (let i = 0; i < n; i += 3) if (T.getY(i) + T.getY(i + 1) + T.getY(i + 2) > 1.5) raster(pos, i * 3, (k) => { if (cells[k] < 2) cells[k] = rut; });
      } else if (o.material === render.waterMaterial) water.push(plainly(o, colour('water'), wet));
      else if (o.material === render.riverMaterial) water.push(plainly(o, colour('river'), wet));
      else if (o.material && o.material.isMeshLambertMaterial && at.count > 1000 && !o.material.userData.chunk && (o.geometry.boundingBox || (o.geometry.computeBoundingBox(), o.geometry.boundingBox)).max.x > B.maxX + 200) {
        if (o.material === Rome.country.land()) ring = beyond.length;
        beyond.push(o.geometry.getAttribute('aTex') ? plainly(o) : plainly(o, null, -1));
      }
    }
    // The colour of the bare ground is that of what lies on it; of water, its own.
    const bare = colour('groundDry').map((v, k) => (v + colour('groundGreen')[k]) / 2);
    for (let k = 0; k < cells.length; k++) { const t = cells[k] > 1 && cells[k] !== Rome.textures.COVER_OWN && types[cells[k]], c = t ? t[1] : bare; for (let i = 0; i < 3; i++) paint[k * 3 + i] = root(c[i]); }
    for (const m of water) for (let i = 0; i < m.n; i += 3) raster(m.pos, i * 3, top(0, m.col[0] / 65535, m.col[1] / 65535, m.col[2] / 65535));
    const css = (key) => colour(key).map(round), list = (v) => v.toArray().map((x) => +x.toFixed(4)), uniforms = {};
    for (const [key, u] of Object.entries(Rome.atmosphere.uniforms)) if (u.value && u.value.isVector3) uniforms[key] = list(u.value);
    const strength = (light, c) => list(c.clone().multiplyScalar(light.intensity)), sizes = [];
    for (const key of Object.keys(Rome.palette)) { const t = Rome.textures.of(key); if (t.layer >= 0 && !sizes[t.layer]) sizes[t.layer] = t.size; }
    const picture = await mapPicture();
    const head = {
      light: { dir: uniforms.uLightDir, uni: uniforms, sun: strength(render.sun, render.sun.color), sky: strength(render.hemisphere, render.hemisphere.color), grd: strength(render.hemisphere, render.hemisphere.groundColor), dry: css('groundDry'), green: css('groundGreen') },
      layers, sizes: layers.map((n, i) => sizes[i] || 3), types, own: Rome.textures.COVER_OWN, spawn: Object.assign({ ground: round(game.terrain.heightAt(plan.config.spawn.x, plan.config.spawn.z)) }, plan.config.spawn),
      names: [null].concat(landmarks.map((r) => [r.name, r.english || '', r.description || '', Number.isFinite(r.dateBuilt) ? r.dateBuilt : null, r.id, r.grade || ''])),
      // the landmarks as records, with the box of their model: in the order of `names`
      records: landmarks.map((r) => { const b = Rome.modelBox(r.modelId); return [r.modelId || '', r.position.map(round), r.headingDeg || 0, b ? [b.x0, b.x1, b.z0, b.z1, b.top, b.r].map(round) : null]; }), chunk: plan.chunkSize,
      // for the sound and the birds: the banks of the rivers, the market halls, and where the flocks circle
      rivers: (plan.records('waters') || []).filter((r) => r.type === 'river' && Array.isArray(r.polygon)).map((r) => ({ type: 'river', polygon: r.polygon.map((p) => p.map(Math.round)) })),
      halls: landmarks.filter((r) => /^Macellum/.test(r.name)).map((r) => ({ name: r.name, position: r.position })),
      flocks: new Rome.Birds(plan, game.terrain).homes.map((h) => { const out = {}; for (const k in h) out[k] = typeof h[k] === 'number' ? +h[k].toFixed(4) : h[k]; return out; }),
      carved: carved(),
      marks: { lit: MARK.lit, room: MARK.room, ember: MARK.ember, fire: MARK.fire, opening: OPENING }, places: picture.places,
      water: water.map((m) => pack(block, [m], 'near')), beyond: beyond.map((m) => pack(block, [m], 'mid')),
      ring, terrain: terrain(), field: field(block), bounds: { minX: B.minX, maxX: B.maxX, minZ: B.minZ, maxZ: B.maxZ },
      map: MAP, cover: block.put(cells), picture: [block.put(picture.bytes), picture.bytes.length],
    };
    return { head, text: block.text(), ground };
  }

  const seen = () => ({ high: base64(new Uint8Array(high.buffer)), whose: base64(whose), paint: base64(paint), sure: base64(sure), sorts: base64(sorts), houses });
  
  /** `rgb` (base64, three bytes a square of the map) as a JPEG, in base64 too. */
  function photo(rgb) {
    const text = atob(rgb), canvas = Object.assign(document.createElement('canvas'), { width: MAP.W, height: MAP.H }), ctx = canvas.getContext('2d'), image = ctx.createImageData(MAP.W, MAP.H);
    for (let i = 0; i < MAP.W * MAP.H; i++) { for (let k = 0; k < 3; k++) image.data[i * 4 + k] = text.charCodeAt(i * 3 + k); image.data[i * 4 + 3] = 255; }
    ctx.putImageData(image, 0, 0);
    return canvas.toDataURL('image/jpeg', 0.82).split(',')[1];
  }

  return { tiles: Array.from(tiles.keys()), tile, rooms: furnished.map((r) => r.id), room, props, tours, shared, seen, photo };
};
