/**
 * Street drains: the storm-water inlets that sat in the gutter of the paved streets
 * and fed the sewers (Cloaca Maxima and its branches). Nothing here is stored as a record. It is derived from the
 * road network (`plan.roads`) and the ground, and registered as a derived source (plan/derived.js).
 *
 * An inlet is a dark slot 0.7 m along the street by 0.4 m across, at the kerb, with three stone bars across it.
 * They lie 1.5 cm above the paving, so they add 8 triangles each and no collision. Spacing by road kind:
 * via monumentalis and via publica every 24 m, a vicus every 40 m, alternating sides. Not on lanes with a
 * drain of their own (angiportus), unpaved kinds, steps (clivus), inside squares, nor within 6 m of a junction.
 * Grade D throughout.
 */
(function (Rome) {
  'use strict';

  const LIFT = 0.06; // the paving's height above the highest ground it covers (world/roads.js)
  const UP = [0, 1, 0];
  const D = {
    len: 0.7, wid: 0.4, bars: 3, bar: 0.07, raise: 0.015, barRaise: 0.026,
    fromKerb: 0.32,   // centre this far in from the carriageway's edge
    minCarriage: 2.4, // half width of the carriageway, at least
    junction: 3,      // samples (6 m) kept clear at each end of an edge
    every: { via_monumentalis: 24, via_publica: 24, vicus: 40 },
  };
  const WORDS = ['Street drain', 'street', 'A stone-barred storm-water inlet in the gutter, draining to the sewers.'];

  const sig = (items) => { let s = 0; for (const it of items) { const a = it.v[0]; s = (s * 31 + Math.round(a[0] * 100) * 7 + Math.round(a[2] * 100)) >>> 0; } return s; };

  /** The triangles of an inlet with its middle at `o`, `u` the way of the street and `v` across it. 8 of them. */
  function inlet(o, u, v) {
    const P = (s, c, dy) => [o[0] + u[0] * s + v[0] * c, o[1] + dy, o[2] + u[1] * s + v[1] * c], items = [];
    const quad = (s0, s1, c0, c1, dy, k) => {
      const A = P(s0, c0, dy), B = P(s1, c0, dy), C = P(s1, c1, dy), Dd = P(s0, c1, dy);
      items.push({ v: [A, B, C], n: UP, k, solid: false }, { v: [A, C, Dd], n: UP, k, solid: false });
    };
    const hl = D.len / 2, hw = D.wid / 2, gap = D.len / (D.bars + 1);
    quad(-hl, hl, -hw, hw, 0, 'drain_iron');
    for (let j = 1; j <= D.bars; j++) quad(-hl + gap * j - D.bar / 2, -hl + gap * j + D.bar / 2, -hw, hw, D.barRaise - D.raise, 'drain_bar');
    return items;
  }

  function index(plan, ground) {
    const pieces = new Map();
    const standins = new Map();
    if (!plan.roads) return { pieces: [], cover: [], standins };
    const at = []; // where they are, for the water of the fountains (world/streetlife.js)
    let n = 0;
    for (const e of plan.roads.edges) {
      const every = D.every[e.kind];
      if (!every) continue;
      const S = e.samples;
      let side = 1, since = every / 2; // metres since the last inlet; the first comes half a spacing in
      for (let i = D.junction; i < S.length - D.junction - 1; i++) {
        const a = S[i], b = S[i + 1];
        since += Math.hypot(b.x - a.x, b.z - a.z);
        if (since < every || a.flush || a.carriage < D.minCarriage || (a.paved !== undefined && Number.isFinite(a.paved))) continue;
        // keep off the stepping stones of a lane (every tenth sample)
        if (a.carriage < 3.25 && i % 10 <= 1) continue;
        since = 0; side = -side;
        const t = side * (a.carriage - D.fromKerb);
        const cx = a.x + a.nx * t, cz = a.z + a.nz * t;
        // the paving height is the highest of the ground under the axis and under each edge, plus LIFT
        let h = ground.heightAt(a.x, a.z);
        for (const q of [a.half, -a.half]) h = Math.max(h, ground.heightAt(a.x + a.nx * q, a.z + a.nz * q));
        const y = h + LIFT + D.raise;
        const ux = a.tx, uz = a.tz, vx = a.nx, vz = a.nz;
        const items = inlet([cx, y, cz], [ux, uz], [vx, vz]);
        at.push({ e, i, side, x: cx, z: cz });
        const col = plan.chunkCol(cx), row = plan.chunkRow(cz);
        const id = 'drain-' + n++;
        const pid = 'drains@' + col + ',' + row;
        let p = pieces.get(pid);
        if (!p) pieces.set(pid, (p = { id: pid, col, row, record: { id: 'drains' }, items: [], sig: 0 }));
        p.items.push(...items);
        p.sig = (p.sig + sig(items)) >>> 0;
        if (!standins.has('drains')) standins.set('drains', { id: 'drains', kind: 'drain', title: WORDS[0], category: WORDS[1], description: WORDS[2], grade: 'D', sourceIds: [] });
      }
    }
    return { pieces: Array.from(pieces.values()), cover: [], standins, count: n, at };
  }

  /** Draws a piece into `mb`: thin flat triangles, left out beyond the near level of detail. */
  function draw(mb, piece, terrain, surf, grade) {
    if (mb.detail && mb.detail !== 'near') return;
    const solid = mb.solid;
    mb.owner('drains', piece.record.id);
    mb.solid = false;
    for (const it of piece.items) mb.tri(it.v[0], it.v[1], it.v[2], it.n[0], it.n[1], it.n[2], surf(it.k), grade);
    mb.solid = solid;
  }

  Rome.drains = { index, draw, inlet, WORDS, D };
  if (Rome.derived) Rome.derived.register('drains', Rome.drains);
})(window.Rome);
