/**
 * Saved districts: a quarter with everything that was worked out for
 * it, so the game reads it instead of making it again at every start. One quarter is one file, data/city/district-<id>.js,
 * written by tools/districts.js. Where there is none, the quarter is worked out as before.
 *
 * What is saved, and what makes it out of date:
 *   houses   per lot of data/city/plots.js what the generator chose: type, floors, repair, wings, finish, roof. They stand as they
 *            were saved whatever becomes of the generator, until the settings of the quarter or the regions change (`look`).
 *   rasters  which lot, lane or court every square metre belongs to. Used while nothing the quarter stands among has changed (`sig`).
 *   between  the ground between the houses, the streets and the monuments (world/edgefill.js, world/surrounds.js), as the pieces of
 *            the map chunks whose middle is in the quarter. Used while nothing near those chunks has changed (`near`).
 * What is out of date is worked out again by itself, the same way as without the file; tools/districts.js then saves it anew.
 *
 * What the houses are drawn from (textures, colours, models, the goods in the shops) is not in here, so it can change freely.
 * Lengths are in millimetres. Runs of numbers are packed as text (`write`), 1 character for a small one, and the triangles of a
 * piece stay packed until its chunk is drawn.
 */
(function (Rome) {
  'use strict';

  const VERSION = 1; // raise it when the format changes: every district is then out of date
  const BL = Rome.blocks;
  const PREFIX = 'district/';
  const SOURCES = ['fill', 'surrounds']; // whose pieces are saved: plan.fill, then derived sources
  const REACH = 60; // m round the saved chunks in which a change puts the ground between out of date
  const HEIGHTS = 4; // m between the points at which the ground is looked at for that
  const KINDS = ['landmarks', 'footprints', 'streets', 'waters', 'aqueducts', 'walls', 'gates', 'filllines', 'neighbourhoods', 'regions'];
  const TYPES = Object.keys(BL.TYPES);

  // ------------------------------------------------------------------ numbers as text
  const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const CODE = new Uint8Array(128);
  for (let i = 0; i < 64; i++) CODE[ABC.charCodeAt(i)] = i;

  /** Whole numbers as text: the sign in the lowest bit, then five bits a character, the lowest first. */
  function write(list) {
    let out = '';
    for (const v of list) {
      let u = v < 0 ? -v * 2 - 1 : v * 2;
      while (u > 31) { out += ABC[32 + (u % 32)]; u = Math.floor(u / 32); }
      out += ABC[u];
    }
    return out;
  }

  /** Reads them back one at a time: `next()`, while `at < end`. */
  function reader(text) {
    return {
      at: 0,
      end: text.length,
      next() {
        let u = 0, f = 1, c;
        do { c = CODE[text.charCodeAt(this.at++)]; u += (c & 31) * f; f *= 32; } while (c > 31);
        return u % 2 ? -(u + 1) / 2 : u / 2;
      },
    };
  }

  /** A raster as runs of one value: the step from the value before, and the length. */
  function writeRaster(cells) {
    const out = [];
    for (let c = 0, was = 0; c < cells.length;) {
      let e = c + 1;
      while (e < cells.length && cells[e] === cells[c]) e++;
      out.push(cells[c] - was, e - c);
      was = cells[c];
      c = e;
    }
    return write(out);
  }

  function readRaster(text, cells) {
    const r = reader(text);
    for (let c = 0, v = 0; r.at < r.end;) { v += r.next(); const n = r.next(); if (v) cells.fill(v, c, c + n); c += n; }
    return cells;
  }

  // ------------------------------------------------------------------ what it depends on
  const mix = (h, v) => (Math.imul(h, 31) + (v | 0)) | 0;
  const part = (v) => Math.floor(v * 100 + 0.137); // to the centimetre, and not at a point where a browser's rounding could tip it

  /** The settings of a quarter that its houses follow. `zone` as world/blocks.js has it. */
  function lookKey(zone, regions) {
    const { ring, title, ...set } = zone;
    return BL.hashStr(JSON.stringify([VERSION, set, regions]));
  }

  /** What the lots of a zone stand among: `shapes` and road `edges` near it, its saved layout `plot`, and the ground. */
  function groundKey(zone, shapes, edges, plot, height) {
    let h = BL.hashStr(JSON.stringify([VERSION, zone.ring, plot]));
    for (const s of shapes) { if (s.rect) for (const v of s.rect) h = mix(h, part(v)); else for (const p of s.ring) h = mix(mix(h, part(p[0])), part(p[1])); }
    for (const e of edges) {
      for (const q of e.samples) h = mix(mix(mix(h, part(q.x)), part(q.z)), part(q.half));
      h = mix(mix(h, part(e.width)), BL.hashStr((e.kind || '') + (e.record && e.record.frontage || '')));
    }
    const xs = zone.ring.map((p) => p[0]), zs = zone.ring.map((p) => p[1]);
    return heights(h, [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)], height);
  }

  function heights(h, box, height) {
    for (let x = box[0]; x <= box[2]; x += HEIGHTS) for (let z = box[1]; z <= box[3]; z += HEIGHTS) h = mix(h, part(height(x, z)));
    return h;
  }

  /** The box round every point of a record, or null; a monument's reaches as far as its model does. */
  function boxOf(rec) {
    const b = [Infinity, Infinity, -Infinity, -Infinity];
    const add = (p, r) => { b[0] = Math.min(b[0], p[0] - r); b[1] = Math.min(b[1], p[1] - r); b[2] = Math.max(b[2], p[0] + r); b[3] = Math.max(b[3], p[1] + r); };
    if (Rome.schema.isPoint(rec.position)) add(rec.position, Rome.foundations && rec.modelId ? Rome.foundations.reach(rec) : 0);
    for (const list of [rec.polygon, rec.points, rec.approach]) if (Array.isArray(list)) for (const p of list) if (Rome.schema.isPoint(p)) add(p, 0);
    return b[0] <= b[2] ? b : null;
  }

  /** The box round the chunks of a district, and `REACH` more. */
  function reachOf(plan, chunks) {
    const s = plan.chunkSize, b = [Infinity, Infinity, -Infinity, -Infinity];
    for (const [c, r] of chunks) { const [x, z] = plan.chunkCentre(c, r); b[0] = Math.min(b[0], x - s / 2); b[1] = Math.min(b[1], z - s / 2); b[2] = Math.max(b[2], x + s / 2); b[3] = Math.max(b[3], z + s / 2); }
    return [b[0] - REACH, b[1] - REACH, b[2] + REACH, b[3] + REACH];
  }

  /** What the ground between depends on: every record near the chunks, the houses near them, and the ground. */
  function nearKey(plan, ground, chunks) {
    const box = reachOf(plan, chunks), plots = Rome.data.get('plots') || {};
    let h = VERSION;
    for (const kind of KINDS) for (const rec of plan.records(kind) || []) {
      const b = boxOf(rec);
      if (!b || b[2] < box[0] || b[0] > box[2] || b[3] < box[1] || b[1] > box[3]) continue;
      h = mix(h, BL.hashStr(JSON.stringify(rec)));
      if (kind === 'neighbourhoods' && plots[rec.id]) h = mix(h, BL.hashStr(JSON.stringify(plots[rec.id])));
    }
    return heights(h, box, (x, z) => ground.heightAt(x, z));
  }

  // ------------------------------------------------------------------ the houses
  const SHAPE = { closed: 0, court: 1, well: 2 };

  /** The choices for one lot, as numbers; `words` collects the names. `b` is its building (world/blocks.js). */
  function packHouse(b, word) {
    const lot = b.lot, mm = (v) => Math.round(v * 1000), base = [Math.round(lot.quality * 1e4), mm(lot.life), mm(lot.shops)];
    if (b.vacant) return [-1, lot.storeys, ...base, word(b.vacant)];
    const c = b.choice;
    return [TYPES.indexOf(b.type), lot.storeys, ...base, SHAPE[c.shape], mm(c.wing), mm(c.back), word(c.fin.name), word(c.fin.body), word(c.fin.kind),
      word(c.roof), word(c.roofKey), Math.round(c.upstand * 100), c.attic ? 1 : 0, mm(c.sag)];
  }

  function unpackHouse(q, words) {
    const m = (v) => v / 1000, use = { storeys: q[1], quality: q[2] / 1e4, life: m(q[3]), shops: m(q[4]) };
    if (q[0] < 0) return Object.assign(use, { type: 'vacant', vacant: words[q[5]] });
    return Object.assign(use, { type: TYPES[q[0]], choice: { shape: Object.keys(SHAPE)[q[5]], wing: m(q[6]), back: m(q[7]), fin: { name: words[q[8]], body: words[q[9]], kind: words[q[10]] },
      roof: words[q[11]], roofKey: words[q[12]], upstand: q[13] / 100, attic: !!q[14], sag: m(q[15]) } });
  }

  /** Gives a lot what was saved for it, in place of what the generator would choose. */
  function use(lot, house) {
    lot.type = house.type; lot.storeys = house.storeys; lot.quality = house.quality; lot.life = house.life; lot.shops = house.shops;
    if (house.vacant) lot.vacant = house.vacant;
    lot.tier = BL.tierOf(lot.quality);
    lot.schemaType = lot.type === 'vacant' ? null : BL.TYPES[lot.type].schema;
  }

  // ------------------------------------------------------------------ the pieces of the ground between
  /** Rounds every number in a thing that is no triangle (a model set down, a fountain). */
  const round = (v) => (typeof v === 'number' ? Math.round(v * 1e4) / 1e4 : Array.isArray(v) ? v.map(round) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, o]) => [k, round(o)])) : v);

  /** The triangles among `items` as text, from the corner (x0, z0): their corners, each once, in the order they come up. */
  function packTris(items, x0, z0, word) {
    const kinds = [], kindAt = new Map(), normals = [], normalAt = new Map(), cornerAt = new Map(), corners = [], tris = [];
    const at = (map, key, add) => { let i = map.get(key); if (i === undefined) { i = map.size; map.set(key, i); add(); } return i; };
    let k0 = 0, n0 = 0, last = [0, 0, 0];
    for (const it of items) {
      const kind = [it.k === undefined ? -1 : word(it.k), it.owner === undefined ? -1 : word(it.owner), it.solid === undefined ? 0 : it.solid ? 2 : 1, it.small ? 1 : 0];
      const k = at(kindAt, kind.join(), () => kinds.push(...kind));
      const nv = it.n.map((v) => Math.round(v * 1e4)), n = at(normalAt, nv.join(), () => normals.push(...nv));
      tris.push(k - k0, n - n0);
      k0 = k; n0 = n;
      for (const p of it.v) {
        const q = [Math.round((p[0] - x0) * 1000), Math.round(p[1] * 1000), Math.round((p[2] - z0) * 1000)], top = cornerAt.size;
        const c = at(cornerAt, q.join(), () => { corners.push(q[0] - last[0], q[1] - last[1], q[2] - last[2]); last = q; });
        tris.push(top - c); // 0 for a new one, else how far back it came up
      }
    }
    return write([items.length, kindAt.size, normalAt.size, cornerAt.size, ...kinds, ...normals, ...corners, ...tris]);
  }

  function unpackTris(text, x0, z0, words) {
    const r = reader(text), n = r.next(), nk = r.next(), nn = r.next(), nc = r.next(), out = new Array(n);
    const read = (count) => { const l = new Array(count); for (let i = 0; i < count; i++) l[i] = r.next(); return l; };
    const kinds = read(nk * 4), normals = read(nn * 3), corners = read(nc * 3);
    for (let i = 0, x = 0, y = 0, z = 0; i < corners.length; i += 3) {
      corners[i] = x0 + (x += corners[i]) / 1000; corners[i + 1] = (y += corners[i + 1]) / 1000; corners[i + 2] = z0 + (z += corners[i + 2]) / 1000;
    }
    let k = 0, m = 0, top = 0;
    const corner = () => { const back = r.next(), c = (top - back) * 3; if (!back) top++; return [corners[c], corners[c + 1], corners[c + 2]]; };
    for (let i = 0; i < n; i++) {
      k += r.next(); m += r.next();
      const it = { v: [corner(), corner(), corner()], n: [normals[m * 3] / 1e4, normals[m * 3 + 1] / 1e4, normals[m * 3 + 2] / 1e4] }, f = k * 4;
      if (kinds[f] >= 0) it.k = words[kinds[f]];
      if (kinds[f + 1] >= 0) it.owner = words[kinds[f + 1]];
      if (kinds[f + 2]) it.solid = kinds[f + 2] === 2;
      if (kinds[f + 3]) it.small = true;
      out[i] = it;
    }
    return out;
  }

  const inChunks = (plan, chunks) => {
    const set = new Set(chunks.map(([c, r]) => c + ',' + r));
    return (x, z) => set.has(plan.chunkCol(x) + ',' + plan.chunkRow(z));
  };
  const middle = (poly) => { let x = 0, z = 0; for (const p of poly) { x += p[0]; z += p[1]; } return [x / poly.length, z / poly.length]; };

  /** What `source` put in the chunks: its pieces, the ground they cover, what they are, and the cells it paved. */
  function packSource(plan, found, chunks, x0, z0, word) {
    const mine = inChunks(plan, chunks), out = { pieces: [], cover: [], standins: [], paving: '' };
    const things = new Map();
    for (const p of found.pieces) {
      if (!mine(...plan.chunkCentre(p.col, p.row))) continue;
      const tris = [], loose = [];
      for (const it of p.items) (it.v ? tris : loose).push(it);
      out.pieces.push([word(p.record.id), p.col, p.row, p.sig, tris.length ? packTris(tris, x0, z0, word) : '',
        loose.map((it) => round(it.shrine ? Object.assign({}, it, { shrine: 1 }) : it))]);
      const s = found.standins.get(p.record.id);
      if (s) { const { id, ...rest } = s, text = JSON.stringify(rest); if (!things.has(text)) things.set(text, [rest, []]); if (!things.get(text)[1].includes(word(id))) things.get(text)[1].push(word(id)); }
    }
    out.standins = Array.from(things.values());
    let last = [0, 0];
    const cover = [];
    for (const poly of found.cover) {
      if (!mine(...middle(poly))) continue;
      cover.push(poly.length);
      for (const p of poly) { const q = [Math.round((p[0] - x0) * 1000), Math.round((p[1] - z0) * 1000)]; cover.push(q[0] - last[0], q[1] - last[1]); last = q; }
    }
    out.cover = write(cover);
    if (found.paving) {
      const cells = [], C = Rome.surrounds.CELL;
      for (const c of found.paving.values()) {
        if (!mine((c.i + 0.5) * C, (c.j + 0.5) * C)) continue;
        cells.push(c.i, c.j, word(c.key), c.soft ? 1 : 0, c.sub === true ? 0 : 1);
        if (c.sub !== true) for (let k = 0; k < c.sub.length;) { let e = k + 1; while (e < c.sub.length && c.sub[e] === c.sub[k]) e++; cells.push(c.sub[k] ? k - e : e - k); k = e; }
      }
      out.paving = write(cells);
    }
    return out;
  }

  /** Takes out of `found` what a source that looked round it left in the chunks of saved districts (`skip`: 1 for each of those). */
  function clear(plan, found, skip) {
    const theirs = (x, z) => skip[plan.chunkRow(z) * plan.cols + plan.chunkCol(x)] === 1;
    found.pieces = found.pieces.filter((p) => !skip[p.row * plan.cols + p.col]);
    found.cover = found.cover.filter((poly) => !theirs(...middle(poly)));
    if (found.paving) { const C = Rome.surrounds.CELL; for (const [k, c] of found.paving) if (theirs((c.i + 0.5) * C, (c.j + 0.5) * C)) found.paving.delete(k); }
  }

  /** Puts what district `D` has of source `name` into `found`. */
  function joinSource(plan, name, found, D) {
    const S = D.between[name], [x0, z0] = D.at, words = D.words;
    const shrineAt = (it, id) => Rome.compita.add('fills', plan, it.o[0], it.o[2], id);
    for (const [w, col, row, sig, tris, loose] of S.pieces) {
      if (!plan._builtChunk(col, row)) continue;
      const id = words[w];
      for (const it of loose) if (it.shrine && Rome.compita) it.shrine = shrineAt(it, id);
      const n = tris ? reader(tris).next() : 0;
      const p = { id: id + '@' + col + ',' + row, col, row, record: { id }, sig, count: n + loose.length, loose };
      Object.defineProperty(p, 'items', { configurable: true, enumerable: true, get: () => (n ? unpackTris(tris, x0, z0, words).concat(loose) : loose) });
      found.pieces.push(p);
    }
    for (const [rest, ids] of S.standins) for (const w of ids) found.standins.set(words[w], Object.assign({ id: words[w] }, rest));
    const r = reader(S.cover);
    for (let x = 0, z = 0; r.at < r.end;) {
      const poly = [];
      for (let k = r.next(); k > 0; k--) { x += r.next(); z += r.next(); poly.push([x0 + x / 1000, z0 + z / 1000]); }
      if (plan.built(...middle(poly))) found.cover.push(poly);
    }
    if (found.paving) {
      const SU = Rome.surrounds;
      for (const q = reader(S.paving); q.at < q.end;) {
        const cell = { i: q.next(), j: q.next(), key: words[q.next()], soft: q.next() === 1, sub: true };
        if (q.next()) { cell.sub = new Uint8Array(SU.PIECES); for (let k = 0; k < SU.PIECES;) { const n = q.next(); if (n < 0) cell.sub.fill(1, k, k - n); k += Math.abs(n); } }
        found.paving.set(SU.cellKey(cell.i, cell.j), cell);
      }
    }
  }

  // ------------------------------------------------------------------ one district
  const get = (id) => { const D = Rome.data.get(PREFIX + id); return D && D.version === VERSION ? D : null; };

  /** Whether quarter `id` is saved, or is to be (`saving`, a Set of ids: tools/districts.js). */
  const wanted = (id) => !!get(id) || !!Rome.districts.saving && Rome.districts.saving.has(id);

  /** The chunks whose middle lies in the outline of a quarter. */
  function chunksOf(plan, ring) {
    const out = [];
    for (let r = 0; r < plan.rows; r++) for (let c = 0; c < plan.cols; c++) if (Rome.geom.pointInRing(...plan.chunkCentre(c, r), ring)) out.push([c, r]);
    return out;
  }

  /** Quarter `id` of a plan that is worked out, as the entry to save. */
  function pack(plan, id) {
    const res = plan.derivedSources.blocks.results.find((r) => r.zones[0].id === id), zone = res.zones[0], { i0, j0, W, N } = res.grid;
    const words = [], wordAt = new Map();
    const word = (w) => { if (!wordAt.has(w)) { wordAt.set(w, words.length); words.push(w); } return wordAt.get(w); };
    const R = res.rasters(), chunks = chunksOf(plan, zone.ring), pre = id.length + 1, sources = Object.assign({ fill: plan.fill }, plan.derivedSources);
    const D = { version: VERSION, look: res.keys.look, sig: res.keys.sig, near: nearKey(plan, plan.ground, chunks), at: [i0, j0, W, N], chunks, words,
      houses: res.lots.map((lot) => write(packHouse(res.lotB.get(lot.id), word))),
      courts: res.courts.map((c) => [c.id.slice(pre), c.cells, c.seed]), blocks: res.lanes.map((l) => l.block), beyond: R.beyond, rasters: {}, between: {} };
    for (const k of ['free', 'cls', 'zone', 'occ', 'claim', 'lane', 'back']) D.rasters[k] = writeRaster(R[k]);
    for (const name of SOURCES) D.between[name] = packSource(plan, sources[name], chunks, i0, j0, word);
    return D;
  }

  /**
   * What was saved of the houses of a zone, for world/blocks.js: { house(lot id), layout() }, or null. `layout` is null when what
   * they stand among has changed; the houses that are still there then keep their look all the same. `saved` is the layout
   * of plan/plots.js, unpacked, and `keys` is what `look` and `sig` are now.
   */
  function housing(zone, saved, keys) {
    const D = get(zone.id);
    if (!D || !saved || D.look !== keys.look || D.houses.length !== saved.lots.length) return null;
    const houses = new Map();
    saved.lots.forEach((lot, k) => {
      const r = reader(D.houses[k]), q = [];
      while (r.at < r.end) q.push(r.next());
      houses.set(lot.id, unpackHouse(q, D.words));
    });
    return { house: (id) => houses.get(id) || null, use, layout: D.sig === keys.sig ? () => layout(zone, saved, D, houses) : null };
  }

  /** The layout of a zone read back, as `BL.layoutSteps` returns one. */
  function layout(zone, saved, D, houses) {
    const [i0, j0, W, N] = D.at, n = W * N, Index = n < 900000 ? Int16Array : Int32Array, rasters = {};
    for (const [k, Type] of [['free', Uint8Array], ['cls', Uint8Array], ['zone', Int16Array], ['occ', Uint8Array], ['claim', Index], ['lane', Index], ['back', Index]]) rasters[k] = readRaster(D.rasters[k], new Type(n));
    const V = BL.VARIANTS[zone.density] || {}, character = Rome.quarters ? Rome.quarters.of(zone) : null;
    saved.lanes.forEach((ln, k) => { ln.index = k; ln.block = D.blocks[k]; ln.polys = BL.lanePolys(ln); });
    saved.lots.forEach((lot, k) => {
      const [A, B, C, E] = lot.ring;
      Object.assign(lot, { index: k, zoneIndex: 0, kept: true, centre: [(A[0] + B[0] + C[0] + E[0]) / 4, (A[1] + B[1] + C[1] + E[1]) / 4],
        central: !!V.central, monumental: !!V.monumental, trade: V.industrial ? zone.trade || 'general' : null, character });
      use(lot, houses.get(lot.id));
    });
    const courts = D.courts.map(([id, cells, seed], index) => ({ index, id: zone.id + '.' + id, zone: zone.id, cells, seed }));
    return BL.lookups({ lots: saved.lots, lanes: saved.lanes, courts, blocks: [], grid: { i0, j0, W, N, G: BL.G }, zones: [zone], saved: 'fixed', rasters, beyond: D.beyond });
  }

  /**
   * The districts whose ground between is read, not worked out: { skip: 1 for each of their chunks, row by row, join(name, found) }, or null.
   * CityPlan asks before each of SOURCES; the answer is kept until the houses are indexed again.
   */
  function between(plan, name) {
    const blocks = (plan.derivedSources || {}).blocks;
    if (!blocks || !SOURCES.includes(name)) return null;
    let fixed = plan._fixed;
    if (!fixed || fixed.of !== blocks) {
      const list = blocks.results.filter((r) => r.saved === 'fixed').map((r) => get(r.zones[0].id)).filter((D) => D.near === nearKey(plan, plan.ground, D.chunks));
      fixed = plan._fixed = { of: blocks, list, skip: null, join: (source, found) => { clear(plan, found, fixed.skip); for (const D of list) joinSource(plan, source, found, D); } };
      if (list.length) fixed.skip = new Uint8Array(plan.cols * plan.rows);
      for (const D of list) for (const [c, r] of D.chunks) fixed.skip[r * plan.cols + c] = 1;
    }
    return fixed.skip ? fixed : null;
  }

  const file = (id, D) => 'Rome.data.define(' + JSON.stringify(PREFIX + id) + ', {\n' + Object.entries(D).map(([k, v]) => JSON.stringify(k) + ':' + JSON.stringify(v)).join(',\n') + '\n});\n';

  Rome.districts = { PREFIX, saving: null, get, wanted, pack, file, lookKey, groundKey, housing, between };
})(window.Rome);
