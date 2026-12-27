/**
 * Public rooms: two rooms in the ground floor of ordinary houses that served the whole
 * neighbourhood. They are bays of world/blocks.js, furnished here:
 *
 *   vigiles  a watch-house of the fire brigade: buckets on their pegs, ladder, hooks and axes on the walls, wet quilts, and the pump
 *            in the middle. The brigade's first ones were rented private houses. Open and lit all night.
 *   forica   a public latrine: a dim room behind a plank front with a doorway, a marble bench with keyhole seats on three
 *            sides, a gutter of running water before the feet, a niche of Fortuna with a lamp and a few scratched words.
 *            The one by the Forum Baths at Ostia was made of two shops. Who sits there and who goes in: world/errands.js.
 *
 * A derived source that draws nothing itself: `index` picks the houses, `take` gives one of their shop bays the trade
 * when the block is drawn (blocks.js `groundBays`), `furnish` fits it out. The patrols of world/patrols.js start at the
 * watch-houses. Nothing is stored and no real watch-house is meant (grade D).
 */
(function (Rome) {
  'use strict';

  const settings = {
    /** Seven cohorts, two of the fourteen regions each: a post for every region. */
    posts: 14, latrines: 12,
    /** m from the Forum within which the watch-houses lie. */
    within: 1750,
    /** m between two latrines, and from the monument they serve. */
    apart: 130, reach: 150,
    depth: 4.2, width: 4.4, keepOff: 30,
  };
  const HOUSES = new Set(['tabernae', 'shophouse', 'insula', 'court_insula']);
  /** The doorway of a latrine, the strip of light over its front, and how high its walls are red, m. */
  const DOOR = { w: 1.1, h: 2.05, light: 0.42 }, DADO = 1.25;
  const CROWDED = /^(Thermae|Balnea|Theatrum|Circus|Macellum|Porticus|Saepta|Amphitheatrum)/;
  const WORDS = {
    vigiles: ['Watch-house of the fire brigade', 'A post of the vigiles, the night watch and fire brigade: buckets, hooks, axes, a ladder and a pump, and men on watch all night.'],
    forica: ['Public latrine', 'A row of marble seats over a drain with running water. Nobody expected to sit alone.'],
  };

  /** Words that somebody scratched over the bench: texts that survive, found in Ostia and Herculaneum. */
  const SEVEN = 'Ostia, painted in the Baths of the Seven Sages';
  const SCRATCHED = [
    { k: 'g', la: ['AGITA TE CELERIVS', 'PERVENIES'], en: 'Shake yourself and you will be done sooner.', real: SEVEN },
    { k: 'g', la: ['VT BENE CACARET', 'VENTREM PALPAVIT', 'SOLON'], en: 'To shit well, Solon stroked his belly.', real: SEVEN },
    { k: 'g', la: ['DVRVM CACANTES', 'MONVIT VT NITANT', 'THALES'], en: 'Thales told those who find it hard to push.', real: SEVEN },
    { k: 'g', la: ['VISSIRE TACITE', 'CHILON DOCVIT', 'SVBDOLVS'], en: 'Sly Chilon taught how to fart without a sound.', real: SEVEN },
    { k: 'g', la: ['APOLLINARIS MEDICVS', 'TITI IMP HIC', 'CACAVIT BENE'], en: 'Apollinaris, physician of the emperor Titus, had a good shit here.', real: 'Herculaneum, CIL IV 10619' },
  ];

  let chosen = new Map(); // lot id -> 'vigiles' | 'forica'

  function index(plan, ground) {
    const out = { pieces: [], cover: [], standins: new Map(), shapes: [], posts: [], latrines: [] };
    chosen = new Map();
    const blocks = plan.derivedSources && plan.derivedSources.blocks;
    if (!blocks || !blocks.buildings || !Rome.streetlife) return out;
    const forum = Rome.streetlife.forumTest(plan), cands = [];
    for (const b of blocks.buildings) {
      if (!HOUSES.has(b.type) || b.streetFloor !== null) continue;
      const w = b.wings[0], k = w.faces.findIndex((f) => f.front);
      if (k < 0 || w.faces[k].kind !== 'street' || w.faces[k].cls !== 'main') continue;
      const p = w.ring[k], q = w.ring[(k + 1) % 4], r = w.ring[(k + 2) % 4], o = w.faces[k].o;
      if (Math.hypot(q[0] - p[0], q[1] - p[1]) < settings.width || Math.abs((r[0] - q[0]) * o[0] + (r[1] - q[1]) * o[1]) < settings.depth) continue;
      // no house on a sharp corner, which has no place for the room
      const kit = Rome.blockfill.kit, F = kit.faceOf(p, q, o, b.floorY), half = settings.width / 2;
      if (!kit.roomsOf(b).free(F, F.L / 2 - half + 0.2, F.L / 2 + half - 0.2, settings.depth - 0.8 + (b.arcade || 0))) continue;
      const x = (p[0] + q[0]) / 2, z = (p[1] + q[1]) / 2, drop = b.floorY - ground.heightAt(x + o[0] * 0.8, z + o[1] * 0.8);
      if (drop > 0.3 || drop < -0.15 || forum(x, z)) continue;
      cands.push({ b, x, z, o });
    }
    const use = (c, kind, list) => {
      const id = c.b.lot.id, s = blocks.standins && blocks.standins.get(id);
      chosen.set(id, kind);
      list.push({ id, x: c.x, z: c.z, y: c.b.floorY, o: c.o });
      if (s) { s.title = WORDS[kind][0]; s.description = WORDS[kind][1]; }
      const col = plan.chunkCol(c.x), row = plan.chunkRow(c.z), pid = kind + '@' + col + ',' + row;
      out.pieces.push({ id: pid + ':' + list.length, col, row, record: { id: pid }, items: [], sig: Rome.crowdgen ? Rome.crowdgen.hash(kind + id) : list.length }); // so that a change redraws the chunk
    };
    // latrines first: by the baths and theatres
    for (const l of plan.records('landmarks')) {
      if (out.latrines.length >= settings.latrines) break;
      if (!l.position || !CROWDED.test(l.name || '')) continue;
      let best = null, bd = settings.reach;
      for (const c of cands) {
        const d = Math.hypot(c.x - l.position[0], c.z - l.position[1]);
        if (d < bd && !out.latrines.some((q) => Math.hypot(q.x - c.x, q.z - c.z) < settings.apart)) { bd = d; best = c; }
      }
      if (best) use(best, 'forica', out.latrines);
    }
    // then the watch-houses, each as far from the others as it can be
    const bu = Rome.carts.builtUp(plan), left = cands.filter((c) => !chosen.has(c.b.lot.id) && Math.hypot(c.x, c.z) < settings.within && bu.dist(c.x, c.z) === 0);
    if (left.length) {
      const dist = new Float32Array(left.length).fill(1e9);
      let at = 0, least = 1e9;
      left.forEach((c, i) => { const d = Math.hypot(c.x, c.z); if (d < least) { least = d; at = i; } });
      for (let n = 0; n < settings.posts; n++) {
        use(left[at], 'vigiles', out.posts);
        const a = left[at];
        let far = 0;
        left.forEach((c, i) => { dist[i] = Math.min(dist[i], Math.hypot(c.x - a.x, c.z - a.z)); if (dist[i] > far) { far = dist[i]; at = i; } });
        if (far < 120) break;
      }
    }
    return out;
  }

  /** Gives one bay of the front of building `b` (its `kinds`, blocks.js) to its public room, if it has one. */
  function take(b, kinds) {
    const kind = chosen.get(b.lot.id);
    if (!kind) return;
    const SL = Rome.shoplife;
    let i = kinds.findIndex((k) => SL.isShop(k));
    if (i < 0) i = kinds.findIndex((k) => k === 'slit' || k === 'blank' || k === 'door');
    if (i < 0) i = 0;
    kinds[i] = kind;
  }

  // ------------------------------------------------------------------ what stands in them
  /** A straight bar from p to q ([u, v, y] of frame c), `t` thick: eight triangles. */
  function bar(E, c, p, q, t, key) {
    const A = c.P(...p), B = c.P(...q), d = [0, 1, 2].map((i) => B[i] - A[i]), l = Math.hypot(...d) || 1;
    const u = d.map((v) => v / l), up = Math.abs(u[1]) > 0.9 ? c.X : [0, 1, 0];
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const s = cross(u, up), sl = Math.hypot(...s) || 1, a = s.map((v) => v / sl), b = cross(u, a);
    const at = (o, i, j) => [0, 1, 2].map((k) => o[k] + ((a[k] * i + b[k] * j) * t) / 2);
    const R = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let i = 0; i < 4; i++) {
      const [m, n] = [R[i], R[(i + 1) % 4]], nx = [0, 1, 2].map((k) => a[k] * (m[0] + n[0]) + b[k] * (m[1] + n[1]));
      E.quad(at(A, ...m), at(A, ...n), at(B, ...n), at(B, ...m), nx, key);
    }
  }

  function drum(E, c, u, v, r0, r1, y0, y1, key, n, lidKey) {
    const P = c.P;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.2832, b = ((i + 1) / n) * 6.2832, m = (a + b) / 2, k = [c.X[0] * Math.cos(m) + c.Y[0] * Math.sin(m), 0, c.X[2] * Math.cos(m) + c.Y[2] * Math.sin(m)];
      const at = (r, t, y) => P(u + r * Math.cos(t), v + r * Math.sin(t), y);
      E.quad(at(r0, a, y0), at(r0, b, y0), at(r1, b, y1), at(r1, a, y1), k, key);
      if (lidKey) E.tri(P(u, v, y1 - (lidKey === key ? 0 : 0.04)), at(r1, a, y1 - (lidKey === key ? 0 : 0.04)), at(r1, b, y1 - (lidKey === key ? 0 : 0.04)), [0, 1, 0], lidKey);
    }
  }

  const bucket = (E, c, u, v, y) => { drum(E, c, u, v, 0.1, 0.14, y, y + 0.26, 'wood_weathered', 7, 'water'); bar(E, c, [u - 0.14, v, y + 0.27], [u + 0.14, v, y + 0.27], 0.02, 'cartIron'); };

  function ladder(E, c, a, b, w, n) { // from the middle of its foot a to that of its head b; its rungs run along u
    for (const s of [-1, 1]) bar(E, c, [a[0] + (s * w) / 2, a[1], a[2]], [b[0] + (s * w) / 2, b[1], b[2]], 0.055, 'timber');
    for (let i = 1; i <= n; i++) { const t = i / (n + 1), m = a.map((v, k) => v + (b[k] - v) * t); bar(E, c, [m[0] - w / 2, m[1], m[2]], [m[0] + w / 2, m[1], m[2]], 0.035, 'timber'); }
  }

  const FURNISH = {
    vigiles(E, c, o) {
      const { box } = Rome.shoplife, { x0, x1, fy, deep, R, yG } = o, back = -R - deep, mid = (x0 + x1) / 2, was = E.mark;
      if (o.roomOk) {
        // the pump (sipho): a tub with two bronze cylinders, the rocking beam over them and the spout between
        const pu = mid + 0.35, pv = back + 1.75;
        E.solid = true;
        box(E, c, pu - 0.6, pu + 0.6, pv - 0.36, pv + 0.36, fy + 0.22, fy + 0.72, 'timber');
        E.solid = false;
        E.quad(c.P(pu - 0.54, pv - 0.3, fy + 0.725), c.P(pu + 0.54, pv - 0.3, fy + 0.725), c.P(pu + 0.54, pv + 0.3, fy + 0.725), c.P(pu - 0.54, pv + 0.3, fy + 0.725), [0, 1, 0], 'water');
        for (const s of [-1, 1]) {
          for (const t of [-1, 1]) box(E, c, pu + s * 0.45 - 0.05, pu + s * 0.45 + 0.05, pv + t * 0.3 - 0.05, pv + t * 0.3 + 0.05, fy, fy + 0.22, 'timber', 'fblr');
          drum(E, c, pu + s * 0.28, pv, 0.1, 0.1, fy + 0.4, fy + 0.98, 'bronze', 8, 'bronze_dark');
          bar(E, c, [pu + s * 0.28, pv, fy + 0.95], [pu + s * 0.28, pv, fy + 1.27], 0.03, 'cartIron');
        }
        bar(E, c, [pu - 1.05, pv, fy + 1.3], [pu + 1.05, pv, fy + 1.3], 0.07, 'timber');
        drum(E, c, pu, pv, 0.05, 0.04, fy + 0.7, fy + 1.55, 'bronze', 6);
        bar(E, c, [pu, pv, fy + 1.53], [pu + 0.12, pv + 0.5, fy + 1.75], 0.05, 'bronze');
        // buckets on pegs down one wall, hooks and axes on the back, the ladder over them
        for (let i = 0; i < 5; i++) { const v = -R - 0.55 - i * 0.55; if (v > back + 0.3) bucket(E, c, x0 + 0.17, v, fy + 1.35); }
        box(E, c, x0, x0 + 0.03, back + 0.2, -R - 0.3, fy + 1.66, fy + 1.76, 'timber', 'frt');
        ladder(E, c, [x0 + 0.95, back + 0.5, fy], [x0 + 0.95, back + 0.08, fy + 2.6], 0.42, 7);
        for (let i = 0; i < 3; i++) { // hooks for pulling down what burns
          const u = mid + 0.1 + i * 0.28;
          bar(E, c, [u, back + 0.3, fy], [u, back + 0.07, fy + 2.5], 0.04, 'timber');
          bar(E, c, [u, back + 0.07, fy + 2.48], [u + 0.2, back + 0.1, fy + 2.36], 0.035, 'cartIron');
        }
        for (let i = 0; i < 3; i++) { // axes
          const u = x1 - 0.25 - i * 0.3;
          bar(E, c, [u, back + 0.06, fy + 1.05], [u, back + 0.06, fy + 1.75], 0.035, 'timber');
          box(E, c, u - 0.13, u + 0.05, back + 0.04, back + 0.09, fy + 1.6, fy + 1.74, 'cartIron', 'flrt');
        }
        // quilts to smother flames, and the bench of those on watch
        box(E, c, x1 - 0.62, x1 - 0.06, back + 0.3, back + 0.95, fy, fy + 0.3, 'cloth');
        box(E, c, x1 - 0.58, x1 - 0.1, back + 0.36, back + 0.9, fy + 0.3, fy + 0.42, 'painted_red_faded');
        E.solid = true;
        box(E, c, x1 - 0.42, x1 - 0.06, back + 1.4, back + 2.9, fy + 0.4, fy + 0.46, 'timber');
        E.solid = false;
        for (const v of [back + 1.55, back + 2.75]) box(E, c, x1 - 0.38, x1 - 0.1, v - 0.04, v + 0.04, fy, fy + 0.4, 'timber', 'fblr');
      }
      // outside, close to the wall, by day and night
      E.mark = 0;
      const s0 = o.h.x0 - 0.2;
      if (s0 - x0 > 0.1) ladder(E, c, [s0 - 0.12, 0.62, yG], [s0 - 0.12, 0.1, yG + 3.1], 0.4, 8);
      drum(E, c, o.h.x1 + 0.12, 0.34, 0.26, 0.3, yG - 0.1, yG + 0.75, 'wood_weathered', 9, 'water');
      for (const [u, v] of [[-0.42, 0.24], [-0.4, 0.55]]) bucket(E, c, o.h.x1 + 0.12 + u, v, yG);
      E.mark = was;
      const P = (u, v) => { const p = c.P(u, v, fy); return { x: p[0], z: p[2] }; }, at = c.P(mid, 0, fy);
      const men = [];
      const man = (u, v, tu, tv, more, dy) => { const p = P(u, v), q = P(tu, tv); men.push(Object.assign({ x: p.x, z: p.z, to: [q.x, q.z], dy: dy || 0, sort: 'labourer' }, Rome.patrols ? Rome.patrols.uniform(men.length) : {}, more)); };
      if (o.roomOk) {
        man(mid - 0.55, -R - 0.75, mid - 0.4, 3, { roof: true });
        man(x1 - 0.42, back + 2.05, mid, back + 2, { roof: true, sits: true });
      }
      man(o.h.x0 + 0.35, 0.75, mid + 1, 3, { light: true }, yG - fy);
      E.spot({ t: 'post', x: at[0], y: fy, z: at[2], people: men });
    },

    forica(E, c, o) {
      const { box, MARK } = Rome.shoplife, { x0, x1, fy, deep, R, h, yG } = o, back = -R - deep, front = -R - 0.75, was = E.mark, S = 0.5, H = 0.45;
      if (!o.roomOk) return;
      const mid = (h.x0 + h.x1) / 2, d0 = mid - DOOR.w / 2, d1 = mid + DOOR.w / 2, sill = h.y1 - DOOR.light, X = [c.X[0], c.X[2]], Y = [c.Y[0], c.Y[2]];
      E.solid = true;
      // planks close the shop's front but for a doorway; the strip of light over them is all the window there is
      if (d0 - h.x0 > 0.05) for (const [a, b] of [[h.x0, d0], [d1, h.x1]]) box(E, c, a, b, -R - 0.05, -R + 0.01, fy + 0.03, sill, 'wood_weathered');
      box(E, c, d0, d1, -R - 0.05, -R + 0.01, fy + DOOR.h, sill, 'wood_weathered');
      E.solid = false;
      for (const u of [d0 - 0.05, d1 + 0.05]) box(E, c, u - 0.05, u + 0.05, -R - 0.08, -R + 0.05, fy + 0.02, sill, 'timber', 'fblr');
      box(E, c, h.x0, h.x1, -R - 0.08, -R + 0.05, sill, sill + 0.07, 'timber');
      for (let i = 1, n = Math.round((h.x1 - h.x0) / 0.3); i < n; i++) { const u = h.x0 + ((h.x1 - h.x0) * i) / n; box(E, c, u - 0.018, u + 0.018, -R - 0.04, -R, sill + 0.07, h.y1, 'timber', 'fblr'); }
      // red to the height of a sitter's head, white over it: 2 cm before the plaster of the room
      const D = DADO, dim = (u, v, y) => { const p = c.P(u, v, y); p[3] = Math.max(0.2, 0.46 + (0.24 * (v + R)) / deep); return p; };
      const red = (a, b, n) => { E.quad(dim(...a, fy), dim(...b, fy), dim(...b, fy + D), dim(...a, fy + D), n, 'painted_red'); E.quad(dim(...a, fy + D), dim(...b, fy + D), dim(...b, fy + D + 0.05), dim(...a, fy + D + 0.05), n, 'painted_blue'); };
      red([x0, back + 0.02], [x1, back + 0.02], c.Y);
      red([x0 + 0.02, back], [x0 + 0.02, -R], c.X);
      red([x1 - 0.02, back], [x1 - 0.02, -R], c.nX);
      E.solid = true;
      // the bench along the back and both sides
      box(E, c, x0, x1, back, back + S, fy + H - 0.08, fy + H, 'marble', 'ft');
      for (const [a, b, side] of [[x0, x0 + S, 'r'], [x1 - S, x1, 'l']]) { box(E, c, a, b, back + S, front, fy + H - 0.08, fy + H, 'marble', side + 'tf'); }
      box(E, c, x0, x1, back, back + S - 0.05, fy, fy + H - 0.08, 'marble', 'f');
      box(E, c, x0, x0 + S - 0.05, back + S, front, fy, fy + H - 0.08, 'marble', 'rf');
      box(E, c, x1 - S + 0.05, x1, back + S, front, fy, fy + H - 0.08, 'marble', 'lf');
      E.solid = false;
      const sits = [];
      /** A seat: the round hole, the slot to the edge and the slot below it; (u, v) its middle, (du, dv) towards the feet. */
      const seat = (u, v, du, dv) => {
        const y = fy + H + 0.006, a = 0.1, P = (s, t, yy) => c.P(u + du * t - dv * s, v + dv * t + du * s, yy);
        const ring = [];
        for (let i = 0; i < 8; i++) ring.push(P(Math.sin(i * 0.785 + 0.39) * a, Math.cos(i * 0.785 + 0.39) * a - 0.02, y));
        for (let i = 1; i < 7; i++) E.tri(ring[0], ring[i], ring[i + 1], [0, 1, 0], 'sewer_dark');
        E.quad(P(-0.04, 0.05, y), P(0.04, 0.05, y), P(0.04, S / 2 + 0.002, y), P(-0.04, S / 2 + 0.002, y), [0, 1, 0], 'sewer_dark');
        const n = [c.X[0] * du + c.Y[0] * dv, 0, c.X[2] * du + c.Y[2] * dv], f = S / 2 + 0.006;
        E.quad(P(-0.055, f, fy + 0.12), P(0.055, f, fy + 0.12), P(0.055, f, fy + H), P(-0.055, f, fy + H), n, 'sewer_dark');
        sits.push([u, v, du, dv]);
      };
      const nu = Math.floor((x1 - x0 - 2 * S - 0.2) / 0.58), nv = Math.floor((front - back - S - 0.2) / 0.58);
      for (let i = 0; i < nu; i++) seat((x0 + x1) / 2 + (i - (nu - 1) / 2) * 0.58, back + S / 2, 0, 1);
      for (let i = 0; i < nv; i++) for (const s of [1, -1]) seat(s > 0 ? x0 + S / 2 : x1 - S / 2, back + S + 0.35 + i * 0.58, s, 0);
      // the gutter before the feet, and the bowls one dips water with
      const g = S + 0.42, w = 0.13, y = fy + 0.015;
      const run = (a, b, v0, v1) => { E.quad(c.P(a - 0.05, v0 - 0.05, y), c.P(b + 0.05, v0 - 0.05, y), c.P(b + 0.05, v1 + 0.05, y), c.P(a - 0.05, v1 + 0.05, y), [0, 1, 0], 'travertine'); E.quad(c.P(a, v0, y + 0.006), c.P(b, v0, y + 0.006), c.P(b, v1, y + 0.006), c.P(a, v1, y + 0.006), [0, 1, 0], 'water'); };
      run(x0 + g, x1 - g, back + g, back + g + w);
      run(x0 + g, x0 + g + w, back + g + w, front - 0.1);
      run(x1 - g - w, x1 - g, back + g + w, front - 0.1);
      for (const [u, v] of [[(x0 + x1) / 2 + 0.33, back + g + w + 0.13], [x0 + g + w + 0.13, (back + front) / 2 + 0.2], [x1 - g - w - 0.13, (back + front) / 2 - 0.35]]) drum(E, c, u, v, 0.05, 0.09, fy, fy + 0.06, 'terracotta', 7, 'water');
      // the basin by the door, and sponges on sticks in a tub
      E.solid = true;
      drum(E, c, h.x1 - 0.42, -R - 0.42, 0.12, 0.14, fy, fy + 0.7, 'marble', 8);
      drum(E, c, h.x1 - 0.42, -R - 0.42, 0.16, 0.32, fy + 0.7, fy + 0.88, 'marble', 10, 'water');
      E.solid = false;
      drum(E, c, h.x0 + 0.4, -R - 0.35, 0.13, 0.15, fy, fy + 0.35, 'terracotta', 8, 'water');
      for (const [a, b] of [[0.06, 0.05], [-0.07, 0.02], [0.01, -0.07]]) bar(E, c, [h.x0 + 0.4, -R - 0.35, fy + 0.2], [h.x0 + 0.4 + a * 2, -R - 0.35 + b * 2, fy + 0.72], 0.018, 'timber');
      // Fortuna, who kept those who sit here from harm, in a niche over the bench with a lamp that never goes out
      const nu0 = (x0 + x1) / 2, ny = fy + D + 0.12, nv0 = back + 0.004;
      E.quad(dim(nu0 - 0.17, nv0, ny), dim(nu0 + 0.17, nv0, ny), dim(nu0 + 0.17, nv0, ny + 0.5), dim(nu0 - 0.17, nv0, ny + 0.5), c.Y, 'painted_blue');
      box(E, c, nu0 - 0.28, nu0 + 0.28, back, back + 0.2, ny - 0.05, ny, 'marble', 'flrt');
      for (const s of [-1, 1]) box(E, c, nu0 + s * 0.2 - 0.03, nu0 + s * 0.2 + 0.03, back, back + 0.07, ny, ny + 0.5, 'stucco_white', 'flr');
      box(E, c, nu0 - 0.26, nu0 + 0.26, back, back + 0.09, ny + 0.5, ny + 0.55, 'stucco_white', 'flrt');
      E.tri(c.P(nu0 - 0.26, back + 0.09, ny + 0.55), c.P(nu0 + 0.26, back + 0.09, ny + 0.55), c.P(nu0, back + 0.09, ny + 0.7), c.Y, 'painted_red');
      drum(E, c, nu0, back + 0.08, 0.055, 0.03, ny, ny + 0.24, 'terracotta', 7);
      drum(E, c, nu0, back + 0.08, 0.03, 0.025, ny + 0.24, ny + 0.31, 'terracotta', 6, 'terracotta');
      bar(E, c, [nu0 + 0.05, back + 0.1, ny + 0.12], [nu0 + 0.09, back + 0.1, ny + 0.26], 0.035, 'stucco_ochre'); // her horn of plenty
      drum(E, c, nu0 - 0.17, back + 0.15, 0.03, 0.045, ny, ny + 0.035, 'terracotta', 6, 'terracotta');
      E.mark = MARK.fire;
      box(E, c, nu0 - 0.185, nu0 - 0.155, back + 0.17, back + 0.2, ny + 0.035, ny + 0.095, 'lampGlow', 'fblrt');
      E.mark = was;
      if (Rome.writing) { // one to the right of her, one on each side wall, no two alike
        const k = o.seed >>> 0, n = SCRATCHED.length, y = fy + D + 0.42, at = (i) => SCRATCHED[(k + i * (1 + (k % (n - 1)))) % n], w = Math.min(1.1, deep - 1.2);
        E.text(Rome.writing.onWall(at(0), c.P(x0 + 0.01, back + deep * 0.5, y), X, w, 0.4));
        E.text(Rome.writing.onWall(at(1), c.P(x1 - 0.01, back + deep * 0.42, y + 0.12), [-X[0], -X[1]], w, 0.4));
        if (x1 - x0 > 2.6) E.text(Rome.writing.onWall(at(2), c.P((nu0 + 0.3 + x1) / 2, back + 0.01, y), Y, (x1 - nu0) * 0.7, 0.32));
      }
      const flat = (u, v) => { const p = c.P(u, v, fy); return [p[0], p[2]]; }, m = flat((x0 + x1) / 2, (back + front) / 2);
      E.spot({
        t: 'latrine', x: m[0], y: fy, z: m[1], g: yG, door: [flat(mid, 0.85), flat(mid, -R - 0.75)], wait: flat(d1 + 0.55, 0.6),
        seats: sits.map(([u, v, du, dv]) => ({ at: flat(u - du * 0.02, v - dv * 0.02), stand: flat(u + du * 0.58, v + dv * 0.58), to: [X[0] * du + Y[0] * dv, X[1] * du + Y[1] * dv] })),
      });
    },
  };

  if (Rome.shoplife) {
    Rome.shoplife.TRADES.vigiles = { base: 'shop', w: 0, open: true, flue: 0, sign: 'painted_red', word: 'watch-house', furnish: FURNISH.vigiles };
    Rome.shoplife.TRADES.forica = { base: 'shop', w: 0, open: true, flue: 0, sign: 'marble', word: 'latrine', walls: 'stucco_white', floor: 'cocciopesto', dim: 0.72, furnish: FURNISH.forica };
  }

  /**
   * The latrines inside great buildings, by model: the doorway of each in the model's frame (x east, y north, z its floor). The
   * models have the seats; the street ones above are rooms of ordinary houses.
   */
  const INSIDE = {
    MT_thermae_titi: [[38, 24.5, 0], [-38, 24.5, 0]],
    'lm-0073_thermae_agrippae': [[32, 18, 0]],
    'lm-0075_thermae_neronis': [[36, 31, 0]],
    M31_baths_of_trajan: [[-45, -66.25, 0]], // the same block, turned round and a quarter larger
    'lm-0032_theatrum_pompei': [[-68, 157.8, 0.1]],
  };

  /**
   * Every public latrine: { rec, x, z, y }, its doorway and its floor. In a house that is the middle of the front until its block
   * is drawn near, as only then its bay is known. `rec` names it: { id, name }.
   */
  function latrines(plan, ground) {
    const src = plan.derivedSources && plan.derivedSources.publicrooms, out = [];
    for (const l of (src && src.latrines) || []) {
      const near = Rome.errands && Rome.errands.nearest('latrine', l.x, l.z, 25), [x, z] = near ? near.s.door[0] : [l.x, l.z];
      out.push({ rec: { id: 'latrine ' + l.id, name: WORDS.forica[0] }, x, z, y: l.y });
    }
    for (const r of plan.records('landmarks')) {
      const list = Object.hasOwn(INSIDE, r.modelId || '') && plan.builtRecord(r) ? INSIDE[r.modelId] : [];
      if (!list.length) continue;
      const place = Rome.interiors.frame(r, ground.heightAt(r.position[0], r.position[1]));
      list.forEach((at, i) => {
        const [x, y, z] = place(...at);
        out.push({ rec: { id: 'latrine ' + r.id + ' ' + i, name: WORDS.forica[0] }, x, z, y });
      });
    }
    return out;
  }

  Rome.publicRooms = { phase: 'late', index, draw() {}, take, settings, latrines, chosen: () => chosen };
  if (Rome.derived) { Rome.derived.neighbourhood.add('publicrooms'); Rome.derived.register('publicrooms', Rome.publicRooms, 'farms'); }
})(window.Rome);
