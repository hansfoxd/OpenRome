/**
 * Street life: the neighbourhood fountains and the muck carts. A derived source
 * (plan/derived.js), late phase, in front of the farms and trees, so they keep off. Nothing is stored; grade D.
 *
 *   fountains  the lacus of kit K13. The street-edge fill sets a few in its pockets; here the built streets get theirs, about
 *              one every 80 m, by the crossings first. Beside the street where the free ground is deep enough, else astride the kerb of a
 *              vicus no cart route uses, as at Pompeii. Its water, sound and people come by themselves (world/emitters.js, errands.js).
 *              What overflows trickles along the gutter to the nearest drain, or to one of its own (`overflow`).
 *   carts      a muck cart on free ground beside a street, with somebody who gathers droppings round it (world/errands.js).
 *
 * The Forum Romanum and what lies within 30 m of it get neither.
 */
(function (Rome) {
  'use strict';

  const settings = {
    /** m between two fountains of ours, and from one of ours to any other. */
    gap: 78, apart: 62,
    /** m of free ground a fountain wants beside the street, and a cart. */
    room: 2.7, cartRoom: 2.5, cartGap: 380,
    /** Most rise of the street over 2 m of its length. */
    slope: 0.12,
    /** m that a basin astride the kerb stands out into the carriageway. */
    out: 0.6,
    keepOff: 30,
  };
  const KINDS = new Set(['vicus', 'clivus', 'via_publica', 'glareata', 'terrena']);
  const FREE = new Set(['terrain', 'fill', 'block']);
  const HALF = [0.85, 0.725]; // of the basin, along and across

  function rng(seed) {
    let s = seed | 0;
    return () => {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const seedAt = (x, z) => (Math.imul(Math.round(x * 2), 374761393) ^ Math.imul(Math.round(z * 2), 668265263)) | 0;

  /** Points on a grid of `size` m: add(x, z, data), near(x, z, r) -> the first within r, or null. */
  class Dots {
    constructor(size) { this.size = size; this.map = new Map(); }
    add(x, z, d) { const k = Math.floor(x / this.size) * 65536 + Math.floor(z / this.size), l = this.map.get(k); if (l) l.push([x, z, d]); else this.map.set(k, [[x, z, d]]); }
    near(x, z, r) {
      const n = Math.ceil(r / this.size), i = Math.floor(x / this.size), j = Math.floor(z / this.size);
      for (let a = i - n; a <= i + n; a++) for (let b = j - n; b <= j + n; b++) {
        const l = this.map.get(a * 65536 + b);
        if (l) for (const p of l) if (Math.hypot(p[0] - x, p[1] - z) < r) return p;
      }
      return null;
    }
  }

  /** True on the Forum Romanum and close to it: the user keeps that as it is. */
  function forumTest(plan) {
    const rings = plan.records('footprints').filter((r) => r.type === 'plaza' && /^Forum Romanum/.test(r.name || '') && r.polygon).map((r) => r.polygon);
    return (x, z) => rings.some((r) => {
      if (Math.abs(r[0][0] - x) > 400 || Math.abs(r[0][1] - z) > 400) return false;
      if (Rome.geom.pointInRing(x, z, r)) return true;
      return r.some((a, i) => Rome.geom.distToSegment(x, z, a, r[(i + 1) % r.length]).d < settings.keepOff);
    });
  }

  /** Where carts drive, as dots (world/carts.js). */
  function driven(plan) {
    const list = plan._carts && plan._carts.list;
    if (list && plan._driven && plan._driven.list === list) return plan._driven.dots;
    const d = new Dots(4);
    for (const v of (plan._carts && plan._carts.list) || []) if (v.x && v.where) for (let i = 0; i < v.x.length; i += 2) if (!d.near(v.x[i], v.z[i], 1)) d.add(v.x[i], v.z[i]);
    plan._driven = { list, dots: d };
    return d;
  }

  function index(plan, ground) {
    const pieces = [], standins = new Map(), shapes = [], out = { pieces, cover: [], standins, shapes };
    if (!Rome.carts || !plan.roads || !plan.bounds) return out;
    const claims = Rome.surfaces.claimsOf(plan), bu = Rome.carts.builtUp(plan), forum = forumTest(plan), carts = driven(plan);
    const things = new Dots(4), basins = new Dots(40), ours = [];
    for (const p of (plan.fill && plan.fill.pieces) || []) for (const it of p.loose || p.items) {
      if (it.fountain && it.o) basins.add(it.o[0], it.o[2]);
      if (!it.m) continue;
      things.add(it.o[0], it.o[2]);
      if (it.m === 'K13_lacus') basins.add(it.o[0], it.o[2]);
    }
    for (const r of plan.records('landmarks')) if (r.position && /^(Meta Sudans|Lacus|Fons)/.test(r.name || '')) basins.add(r.position[0], r.position[1]);
    const props = plan.records('props') || [];
    for (const r of props) if (r.position) things.add(r.position[0], r.position[1]);
    const mouths = new Dots(8), blocks = plan.derivedSources && plan.derivedSources.blocks;
    for (const l of (blocks && blocks.lanes) || []) for (const p of [l.points[0], l.points[l.points.length - 1]]) mouths.add(p[0], p[1]);
    for (const l of plan.records('landmarks')) if (Array.isArray(l.approach)) for (const p of l.approach) mouths.add(p[0], p[1]);
    for (const g of plan.records('gates') || []) if (g.position) for (const a of [0, 1, 2, 3]) for (const r of [0, 6]) mouths.add(g.position[0] + Math.cos(a * 1.57) * r, g.position[1] + Math.sin(a * 1.57) * r);

    /** Is the rectangle at sample s, side k, from v0 to v1 m off the axis and `half` m each way along, free of everything? */
    const free = (s, k, v0, v1, half, layers) => {
      const nu = Math.max(2, Math.ceil(half * 2)), nv = Math.max(1, Math.ceil((v1 - v0) / 0.6));
      for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
        const u = -half + (2 * half * i) / nu, v = (v0 + ((v1 - v0) * j) / nv) * k, x = s.x + s.tx * u + s.nx * v, z = s.z + s.tz * u + s.nz * v;
        if (!layers.has(claims.layerAt(x, z))) return false;
      }
      const m = ((v0 + v1) / 2) * k;
      return !things.near(s.x + s.nx * m, s.z + s.nz * m, half + 0.5);
    };
    const STREET = new Set(['street']), ANY = new Set(['terrain', 'fill', 'block', 'street']);

    const cands = [], spots = [];
    for (const e of plan.roads.edges) {
      const S = e.samples, K = Rome.roadkinds.of(e.kind);
      if (!S || S.length < 9 || !KINDS.has(e.kind) || K.unseen) continue;
      const H = Rome.roads.heights(e, ground), r = rng(seedAt(S[0].x, S[0].z) ^ S.length);
      const ends = [e.from && e.from.streets > 2, e.to && e.to.streets > 2];
      for (let i = 3; i < S.length - 3; i++) {
        const s = S[i];
        if (s.flush || !plan.built(s.x, s.z) || bu.dist(s.x, s.z) > 0 || forum(s.x, s.z) || Math.abs(H[i + 1] - H[i - 1]) > settings.slope * 2) continue;
        const cross = Math.min(ends[0] ? i : 1e3, ends[1] ? S.length - 1 - i : 1e3), rank = r() + (cross < 7 ? 0 : cross < 12 ? 0.6 : 1);
        const first = r() < 0.5 ? 1 : -1;
        for (const k of [first, -first]) cands.push({ e, i, s, k, rank, h: H[i], poor: K.unpaved });
        if (i % 4 === 0) spots.push({ e, i, s, k: first, h: H[i], rank: r() });
      }
    }
    cands.sort((a, b) => a.rank - b.rank);
    const inlets = (plan.derivedSources && plan.derivedSources.drains && plan.derivedSources.drains.at) || [];
    /**
     * The way the overflow takes from a basin at sample c.i, whose street side is `v` m off the axis: over the footway if it stands
     * behind it, then down the gutter to a drain. { way: [[x, y, z], ...], drain: triangles or null }, or null where it cannot run.
     */
    const overflow = (c, v, r) => {
      const { e, i, k, s } = c, S = e.samples, H = Rome.roads.heights(e, ground), fall = H[Math.min(i + 3, S.length - 1)] - H[Math.max(i - 3, 0)];
      if (s.carriage < 1.5 || Rome.roadkinds.of(e.kind).unpaved) return null;
      for (const dir of fall < 0 ? [1, -1] : [-1, 1]) {
        const there = inlets.find((q) => q.e === e && q.side === k && (q.i - i) * dir >= 1 && (q.i - i) * dir <= 7), n = there ? (there.i - i) * dir : 2 + Math.floor(r() * 3);
        const g = (q) => q.carriage - Rome.drains.D.fromKerb, spot = (q, h, t) => [q.x + q.nx * t * k, h, q.z + q.nz * t * k];
        let ok = true;
        for (let j = 0; j <= n + 1; j++) {
          const a = i + j * dir, q = S[a];
          if (a < 3 || a > S.length - 4 || q.flush || q.carriage < 1.5 || Math.abs(H[a] - H[a - dir]) > 0.13 || (H[a] - H[i]) > 0.06 || forum(q.x, q.z)) { ok = false; break; }
        }
        if (!ok) continue;
        const up = 0.02, way = [], q1 = S[i + n * dir];
        if (v > s.carriage) {
          const high = s.foot > 0 ? 0.2 : 0;
          way.push(spot(s, c.h + high + up, v - 0.02), spot(s, c.h + high + up, s.carriage - 0.012));
          if (high) way.push(spot(s, c.h + up, s.carriage - 0.015));
        } else way.push(spot(s, c.h + up, v - 0.03));
        for (let j = 1; j < n * 2; j++) { // a point a metre, wandering a little
          const f = i + (j / 2) * dir, a = S[Math.floor(f)], b = S[Math.ceil(f)], m = f % 1 ? 0.5 : 0, h = H[Math.floor(f)] * (1 - m) + H[Math.ceil(f)] * m, first = v < s.carriage && j === 1;
          const t = (first ? (v + g(a)) / 2 : g(a) + 0.08) + (r() - 0.5) * 0.12;
          way.push([a.x + (b.x - a.x) * m + (a.nx * (1 - m) + b.nx * m) * t * k, h + up, a.z + (b.z - a.z) * m + (a.nz * (1 - m) + b.nz * m) * t * k]);
        }
        const end = spot(q1, H[i + n * dir] + 0.015, g(q1));
        way.push([end[0] - q1.tx * dir * 0.3, end[1] + 0.002, end[2] - q1.tz * dir * 0.3]);
        return { way, drain: there ? null : Rome.drains.inlet(end, [q1.tx, q1.tz], [q1.nx, q1.nz]) };
      }
      return null;
    };
    const own = new Dots(40), put = (id, it, x, z, what, half) => {
      pieces.push({ id, col: plan.chunkCol(x), row: plan.chunkRow(z), record: { id }, items: [it], sig: (seedAt(x, z) ^ Math.round(it.o[1] * 100)) >>> 0 });
      standins.set(id, Object.assign({ id, kind: 'streetlife', category: 'infrastructure', grade: 'D', sourceIds: [] }, what));
      const [a, b] = half, T = it.ax, N = it.ay;
      shapes.push({ kind: 'streetlife', record: null, cover: false, ring: [[-a, -b], [a, -b], [a, b], [-a, b]].map(([u, v]) => [x + T[0] * u + N[0] * v, z + T[1] * u + N[1] * v]) });
      things.add(x, z);
    };
    for (const c of cands) {
      const { s, k } = c;
      if (own.near(s.x, s.z, settings.gap) || basins.near(s.x, s.z, settings.apart)) continue;
      let v = 0, y = 0;
      if (free(s, k, s.half + 0.1, s.half + settings.room, 1.3, FREE)) {
        v = s.half + 0.2 + HALF[1];
        y = ground.heightAt(s.x + s.nx * v * k, s.z + s.nz * v * k);
        if (Math.abs(y - c.h) > 0.5) continue;
      } else if (c.e.kind === 'vicus' && s.foot > 0 && s.carriage >= 1.5 && !carts.near(s.x, s.z, 5) && free(s, k, s.carriage - settings.out, s.half - 0.05, 1.3, STREET) && free(s, k, s.half - 0.05, s.half + 0.5, 1.3, ANY)) {
        v = s.carriage - settings.out + HALF[1];
        y = c.h;
      } else continue;
      const x = s.x + s.nx * v * k, z = s.z + s.nz * v * k;
      if (mouths.near(x, z, 3.4)) continue;
      const ay = [s.nx * k, s.nz * k], ax = [-ay[1], ay[0]], poor = c.poor || rng(seedAt(x, z))() < 0.35;
      own.add(x, z);
      const carving = Rome.wallart.PICTURES[Rome.wallart.fountain(x, z)];
      put('lacus@' + Math.round(x) + ',' + Math.round(z), { m: 'K13_lacus', p: poor ? 'tufa' : 'lacus', o: [x, y, z], ax, ay, run: overflow(c, v - HALF[1], rng(seedAt(x, z) + 1)) }, x, z,
        { title: carving.title, description: 'A stone basin (lacus) with running water from the aqueducts. Most people had no water at home and filled their jars here.' }, HALF);
    }
    const parked = new Dots(100);
    spots.sort((a, b) => a.rank - b.rank);
    for (const c of spots) {
      const { s, k } = c;
      if (parked.near(s.x, s.z, settings.cartGap) || !free(s, k, s.half + 0.15, s.half + settings.cartRoom, 2.4, FREE)) continue;
      const v = (s.half + 0.3 + 0.9) * k, x = s.x + s.nx * v, z = s.z + s.nz * v, y = ground.heightAt(x, z);
      if (Math.abs(y - c.h) > 0.4 || mouths.near(x, z, 4)) continue;
      parked.add(x, z);
      put('muck@' + Math.round(x) + ',' + Math.round(z), { cart: true, o: [x, y, z], ax: [s.nx * k, s.nz * k], ay: [s.tx, s.tz], e: c.e, i: c.i }, x, z,
        { title: 'Muck cart', description: 'Dung was worth money to the gardeners outside the city. Carts that took it away were allowed in the streets by day.' }, [0.95, 2.3]);
    }
    return out;
  }

  /** The overflow of a fountain: a wet band on the paving, the water in it, and the drain where that has none. */
  function trickle(mb, run, surf, grade) {
    const W = run.way, stone = surf('basalt_street'), wet = stone.map((v) => v * 0.38), water = stone.map((v, i) => v * 0.13 + surf('water')[i] * 0.16), solid = mb.solid;
    wet.tex = stone.tex;
    mb.solid = false;
    for (const [paint, half, lift] of [[wet, 0.17, 0], [water, 0.045, 0.008]]) {
      const edge = W.map((p, i) => {
        const a = W[Math.max(0, i - 1)], b = W[Math.min(W.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, w = half * (0.75 + 0.5 * (((i * 7) % 5) / 4)), nx = (-(b[2] - a[2]) / l) * w, nz = ((b[0] - a[0]) / l) * w;
        return [[p[0] + nx, p[1] + lift, p[2] + nz], [p[0] - nx, p[1] + lift, p[2] - nz]];
      });
      for (let i = 0; i + 1 < edge.length; i++) {
        const [a, b] = edge[i], [d, c] = edge[i + 1], p = W[i], q = W[i + 1], down = p[1] - q[1] > 0.1, n = down ? [q[0] - p[0], 0.02, q[2] - p[2]] : [0, 1, 0];
        mb.tri(a, b, c, ...n, paint, grade);
        mb.tri(a, c, d, ...n, paint, grade);
      }
    }
    for (const it of run.drain || []) mb.tri(it.v[0], it.v[1], it.v[2], it.n[0], it.n[1], it.n[2], surf(it.k), grade);
    mb.solid = solid;
  }

  function draw(mb, piece, terrain, surf, grade) {
    const near = !(Rome.lod && Rome.lod.cheap(piece)), solid = mb.solid;
    mb.owner('streetlife', piece.record.id);
    for (const it of piece.items) {
      const [ox, oy, oz] = it.o, [ax, az] = it.ax, [bx, bz] = it.ay;
      const P = (u, v, y) => [ox + ax * u + bx * v, oy + y, oz + az * u + bz * v];
      if (it.cart) {
        if (!near) continue;
        // the prop's own shape, turned: its front (-Z) to -ay
        const to = (p) => { const q = P(p[0], p[2], p[1]); if (p.length > 3) q[3] = p[3]; return q; };
        const pen = { get mark() { return mb.mark; }, set mark(m) { mb.mark = m; }, tri: (a, b, c, nx, ny, nz, base) => mb.tri(to(a), to(b), to(c), ax * nx + bx * nz, ny, az * nx + bz * nz, base, grade) };
        mb.loose = true;
        Rome.propkit.draw(pen, 'dung_cart');
        mb.loose = false;
        mb.spot({ t: 'cart', x: ox, y: oy, z: oz, e: it.e, i: it.i });
        continue;
      }
      const parts = near && Rome.models.get(it.m) && Rome.models.get(it.m)[it.p];
      if (!parts) { // from afar: the block and its water
        const stone = surf(it.p === 'tufa' ? 'tufa' : 'travertine'), [a, b] = HALF, c = [[-a, -b], [a, -b], [a, b], [-a, b]];
        for (let i = 0; i < 4; i++) {
          const p = c[i], q = c[(i + 1) % 4], n = [p[0] + q[0], p[1] + q[1]], nx = ax * n[0] + bx * n[1], nz = az * n[0] + bz * n[1];
          mb.tri(P(p[0], p[1], -0.3), P(q[0], q[1], -0.3), P(q[0], q[1], 0.85), nx, 0, nz, stone, grade);
          mb.tri(P(p[0], p[1], -0.3), P(q[0], q[1], 0.85), P(p[0], p[1], 0.85), nx, 0, nz, stone, grade);
        }
        const q = c.map((p) => P(p[0], p[1], 0.85)), water = surf('water');
        mb.tri(q[0], q[1], q[2], 0, 1, 0, water, grade);
        mb.tri(q[0], q[2], q[3], 0, 1, 0, water, grade);
        continue;
      }
      Rome.emitters.lacus(mb, it, surf, grade);
      if (it.run) trickle(mb, it.run, surf, grade);
      mb.solid = true;
      for (const part of parts) {
        const base = surf(part.key), p = part.positions, ix = part.indices, ao = part.ao;
        const v = (i, k) => { const q = P(p[i * 3], -p[i * 3 + 2], p[i * 3 + 1]); if (ao) q[3] = ao[k] / 255; return q; };
        for (let k = 0; k < ix.length; k += 3) mb.raw(v(ix[k], k), v(ix[k + 1], k + 1), v(ix[k + 2], k + 2), base, grade);
      }
    }
    mb.solid = solid;
  }

  Rome.streetlife = { phase: 'late', index, draw, settings, forumTest, driven, Dots };
  if (Rome.derived) { Rome.derived.neighbourhood.add('streetlife'); Rome.derived.register('streetlife', Rome.streetlife, 'farms'); }
})(window.Rome);
