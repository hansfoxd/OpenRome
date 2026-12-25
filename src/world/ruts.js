/**
 * Wheel ruts: the grooves that carts have worn into the paving of the streets they drive. In Rome such paving has been
 * found by the Forum Boarium and in the Velabrum; at Pompeii the worst ruts are 10 to 20 cm deep. A derived source (plan/derived.js).
 *
 * They lie where the wheels of the carts really go: along both lanes of every way in world/carts.js, over the junctions too, and
 * nowhere else. They come and go along a street, for a worn stone was replaced now and then, and are stronger where more carts drive.
 * A rut is a darker band of the same paving, darkest along its south side, which the sun does not reach, a hair over the street, so it changes no height: nothing
 * else in the game has to know of it. Near detail only. How worn a street was is an estimate (grade D). Earth roads have
 * ruts of their own (world/tracks.js); steps, squares, slabs and the Forum Romanum have none.
 */
(function (Rome) {
  'use strict';

  const settings = {
    /** Half the distance between the wheels of a cart, as they are drawn (render/vehicles.js), and half the width of a rut: the least and what wear adds. */
    gauge: 0.74, half: 0.045, wide: 0.065,
    /** How worn a way is that one cart uses, what each other adds, and at most. */
    wear: 0.5, more: 0.1, most: 1,
    /** m between places where the wear changes; below `sound` a stone is as good as new, `full` above it the wear is whole. */
    patch: 13, sound: 0.3, full: 0.35,
    /** A lane closer than this to the middle of the street is one with the other (m); steps are steeper than `steep`. */
    apart: 0.45, steep: 0.07,
    /** Of the colour of the stone: on the side of a rut that lies in its own shade, the south one, and on the rest. */
    shade: 0.36, floor: 0.66,
    /** m over the paving, and between two points of a rut on a junction. */
    lift: 0.009, step: 0.7,
  };
  const KEYS = ['basalt_street', 'lane_basalt'];
  const NAMES = { slab: '', gravel: '', earth: '', path: '', carriage: KEYS[0], lane: KEYS[1] };
  const SIZE = 13; // numbers for a stretch: two ends [x, y, z], the unit vector across at each, the wear at each, the paving

  /** Smooth noise from 0 to 1 over the city. */
  function patchy(x, z) {
    const u = x / settings.patch, v = z / settings.patch, i = Math.floor(u), j = Math.floor(v), s = (t) => t * t * (3 - 2 * t), a = s(u - i), b = s(v - j);
    const h = (p, q) => Rome.footways.roll((Math.imul(p, 374761393) ^ Math.imul(q, 668265263)) | 0, 23);
    return (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b;
  }

  /** The height of the floor `fan` of a junction (world/roads.js) at (x, z), or null outside it. */
  function heightIn(fan, x, z) {
    const [cx, cy, cz] = fan.centre, R = fan.ring;
    for (let i = 0; i < R.length; i++) {
      const a = R[i], b = R[(i + 1) % R.length], ux = a[0] - cx, uz = a[2] - cz, vx = b[0] - cx, vz = b[2] - cz, d = ux * vz - uz * vx;
      if (Math.abs(d) < 1e-6) continue;
      const s = ((x - cx) * vz - (z - cz) * vx) / d, t = (ux * (z - cz) - uz * (x - cx)) / d;
      if (s >= -0.002 && t >= -0.002 && s + t <= 1.004) return cy + (a[1] - cy) * s + (b[1] - cy) * t;
    }
    return null;
  }

  function index(plan, ground) {
    const pieces = [], out = { pieces, cover: [], standins: new Map(), shapes: [] };
    if (!Rome.carts || !Rome.streetlife || !plan.roads || !plan.bounds) return out;
    const list = Rome.carts.build(plan, ground), forum = Rome.streetlife.forumTest(plan), at = new Map(), key = (x, z) => x + ',' + z;
    for (const e of plan.roads.edges) (e.samples || []).forEach((s, i) => { const k = key(s.x, s.z), l = at.get(k); if (l) l.push([e, i]); else at.set(k, [[e, i]]); });

    // each stretch of the ways once, and how many carts use it
    const ways = new Map();
    for (const v of list) {
      if (!v.x || !v.where) continue;
      for (let i = 0; i + 1 < v.n; i++) {
        const a = key(v.x[i], v.z[i]), b = key(v.x[i + 1], v.z[i + 1]), k = a < b ? a + ';' + b : b + ';' + a, w = ways.get(k);
        if (w) w.carts++; else ways.set(k, { v, i, a, b, carts: 1 });
      }
    }

    const fans = new Map(), chunks = new Map();
    const add = (p, q, m, n, wp, wq, paving) => {
      const col = plan.chunkCol((p[0] + q[0]) / 2), row = plan.chunkRow((p[2] + q[2]) / 2), id = 'ruts@' + col + ',' + row;
      let c = chunks.get(id);
      if (!c) chunks.set(id, (c = { col, row, f: [] }));
      c.f.push(p[0], p[1], p[2], q[0], q[1], q[2], m[0], m[1], n[0], n[1], wp, wq, paving);
    };
    const wear = (x, z, carts) => Math.max(0, Math.min(1, (patchy(x, z) - settings.sound) / settings.full)) * Math.min(settings.most, settings.wear + settings.more * (carts - 1));

    for (const { v, i, a, b, carts } of ways.values()) {
      const x0 = v.x[i], z0 = v.z[i], x1 = v.x[i + 1], z1 = v.z[i + 1], l = Math.hypot(x1 - x0, z1 - z0);
      if (v.bare[i] || v.bare[i + 1] || Math.abs(v.y[i + 1] - v.y[i]) / l > settings.steep) continue;
      if (!plan.built((x0 + x1) / 2, (z0 + z1) / 2) || forum(x0, z0) || forum(x1, z1)) continue;
      const A = at.get(a) || [], B = at.get(b) || [];
      let along = null, node = null;
      for (const p of A) for (const q of B) if (p[0] === q[0] && Math.abs(p[1] - q[1]) === 1) along = [p[0], Math.min(p[1], q[1])];
      let paving;
      if (along) {
        const [e, k] = along, S = e.samples;
        if (S[k].flush || S[k + 1].flush || (k === 0 && (e.gateStart || e.sillStart)) || (k === S.length - 2 && (e.gateEnd || e.sillEnd))) continue;
        paving = KEYS.indexOf(Rome.roads.surface(e, NAMES));
      } else {
        const end = ([e, k]) => (k === 0 ? e.from : k === e.samples.length - 1 ? e.to : null);
        for (const p of A) for (const q of B) if (end(p) && end(p) === end(q)) node = end(p);
        if (!node || !node.runs || !node.mouths) continue;
        if (!fans.has(node)) fans.set(node, Rome.roads.fan(node, ground));
        paving = KEYS.indexOf(Rome.roads.junctionSurface(node, NAMES));
      }
      if (paving < 0) continue;
      // across the way at both ends, halfway between the stretches that meet there
      const across = (j) => {
        const p = Math.max(0, j - 1), q = Math.min(v.n - 1, j + 1), dx = v.x[q] - v.x[p], dz = v.z[q] - v.z[p], d = Math.hypot(dx, dz) || 1;
        return [-dz / d, dx / d];
      };
      const m = across(i), n = across(i + 1);
      const lane = (j) => { const t = Rome.carts.laneAt(v.ch[j]); return t < settings.apart ? 0 : t; }, la = lane(i), lb = lane(i + 1);
      for (const dir of la || lb ? [1, -1] : [1]) for (const wheel of [-settings.gauge, settings.gauge]) {
        const ta = la * dir + wheel, tb = lb * dir + wheel, parts = along ? 1 : Math.max(1, Math.round(l / settings.step));
        const point = (f) => {
          const c = [m[0] + (n[0] - m[0]) * f, m[1] + (n[1] - m[1]) * f], t = ta + (tb - ta) * f, x = x0 + (x1 - x0) * f + c[0] * t, z = z0 + (z1 - z0) * f + c[1] * t;
          const y = along ? v.y[i] + (v.y[i + 1] - v.y[i]) * f : heightIn(fans.get(node), x, z);
          return { c, p: y === null ? null : [x, y, z], w: wear(x, z, carts) };
        };
        let last = point(0);
        for (let j = 1; j <= parts; j++) {
          const next = point(j / parts);
          if (last.p && next.p && last.w + next.w > 0) add(last.p, next.p, last.c, next.c, last.w, next.w, paving);
          last = next;
        }
      }
    }
    for (const [id, c] of chunks) {
      let sig = 0;
      for (let i = 0; i < c.f.length; i++) sig = (Math.imul(sig, 31) + Math.round(c.f[i] * 100)) | 0;
      pieces.push({ id, col: c.col, row: c.row, record: { id }, items: [{ f: new Float32Array(c.f) }], sig: sig >>> 0 });
      out.standins.set(id, { id, kind: 'ruts', title: 'Wheel ruts', category: 'infrastructure', grade: 'D', sourceIds: [], description: 'Grooves that the iron tyres of the carts wore into the paving. Most wheels were kept out of the city by day, so the carts that made these came at night.' });
    }
    return out;
  }

  function draw(mb, piece, terrain, surf, grade) {
    if (mb.detail && mb.detail !== 'near') return;
    const solid = mb.solid, S = settings;
    mb.solid = false;
    mb.loose = true;
    mb.owner('ruts', piece.record.id);
    const [shade, floor] = [S.shade, S.floor].map((tone) => KEYS.map((k) => { const s = surf(k), t = s.map((v) => v * tone); t.tex = s.tex; return t; }));
    for (const { f } of piece.items) for (let i = 0; i < f.length; i += SIZE) {
      const wa = f[i + 10], wb = f[i + 11], south = f[i + 7] > 0 ? 1 : -1;
      const end = (o, c, w) => (t) => { const h = t * (w > 0 ? S.half + S.wide * w : 0); return [f[i + o] + f[i + c] * h, f[i + o + 1] + S.lift, f[i + o + 2] + f[i + c + 1] * h, 1]; };
      const a = end(0, 6, wa), b = end(3, 8, wb), A = a(south * 0.15), B = b(south * 0.15);
      for (const t of [-1, 1]) {
        const base = (t === south ? shade : floor)[f[i + 12]];
        if (wa > 0) mb.tri(a(t), A, B, 0, 1, 0, base, grade);
        if (wb > 0) mb.tri(a(t), B, b(t), 0, 1, 0, base, grade);
      }
    }
    mb.solid = solid;
    mb.loose = false;
  }

  Rome.ruts = { phase: 'late', index, draw, settings };
  if (Rome.derived) Rome.derived.register('ruts', Rome.ruts, 'farms');
})(window.Rome);
