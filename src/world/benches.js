/**
 * Stone benches along the fronts of houses. In the streets of Pompeii at least a hundred stand before 69 houses and shops, most
 * about 0.4 m high and deep and from under a metre to nearly ten long; on such a one the clients of a rich man waited
 * for his morning greeting. world/blocks.js asks here for the blank bays of its street fronts.
 *
 *   against(E, F, x0, x1, o)   a bench in x0..x1 of face F, if one belongs there and there is room to get past; returns whether
 *
 * It is a block of masonry on the footway, solid, and tells its seats to world/errands.js (`E.spot`), which lets people sit
 * there: clients in the morning at a rich door, by day whoever is tired. Shares are estimates (grade D).
 */
(function (Rome) {
  'use strict';

  const settings = {
    /** Of the blank bays on a street: beside the door of a rich house, of another house, and elsewhere. */
    share: { rich: 0.8, house: 0.5, other: 0.2 },
    high: 0.42, deep: 0.4,
    /** Length: the least, and what chance adds; at a rich door up to the whole bay. */
    long: [0.9, 1.5],
    /** m of the footway that stay free between a bench and the kerb. */
    pass: 0.5,
    /** m that a house may stand back from the street: the strip between them is paved with it. */
    back: 1.2,
    /** m between two who sit, and how far a seat is from the wall. */
    elbow: 0.62, seat: 0.22,
  };
  const LAID = [['cocciopesto', 'plaster_cream'], ['cocciopesto', 'cocciopesto'], ['travertine', 'tufa'], ['tufa', 'tufa']]; // the seat and the sides

  // What the street-edge fill (world/edgefill.js) has set on the footways, its own benches among it, on a grid.
  const CELL = 4;
  let set = { fill: null, map: null };
  const cell = (x, z) => Math.floor(x / CELL) * 65536 + Math.floor(z / CELL);
  /** Whether something stands within a bench's depth of the stretch u0..u1 along face F. */
  function taken(terrain, F, u0, u1) {
    const fill = terrain.plan && terrain.plan.fill;
    if (!fill) return false;
    if (set.fill !== fill) {
      set = { fill, map: new Map() };
      for (const p of fill.pieces || []) for (const it of p.loose || p.items) if (it.o) { const k = cell(it.o[0], it.o[2]), l = set.map.get(k); if (l) l.push(it.o); else set.map.set(k, [it.o]); }
    }
    const reach = 1.1; // m from the middle of a thing to its end
    for (let u = u0; ; u = Math.min(u1, u + CELL)) {
      const p = F.P(u, 0, 0.3);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const o of set.map.get(cell(p[0] + a * CELL, p[2] + b * CELL)) || []) {
        const dx = o[0] - F.S[0], dz = o[2] - F.S[1], s = dx * F.e[0] + dz * F.e[1], v = dx * F.o[0] + dz * F.o[1];
        if (s > u0 - reach && s < u1 + reach && v > -0.3 && v < 1.2) return true;
      }
      if (u >= u1) return false;
    }
  }

  /** o: { door: 'rich', 'house' or '' for the kind of door it stands by, terrain, r: random numbers of its own }. */
  function against(E, F, x0, x1, o) {
    const { door, terrain, r } = o, S = settings, room = x1 - x0 - 0.3;
    if (r() >= S.share[door || 'other'] || room < S.long[0]) return false;
    const long = Math.min(room, door === 'rich' ? S.long[0] + 0.6 + r() * 3 : S.long[0] + r() * S.long[1]), a = x0 + 0.15 + r() * (room - long), b = a + long;
    const [seat, side] = LAID[Math.floor(r() * LAID.length)];
    const foot = [a, b].map((u) => {
      const q = F.P(u, 0, S.deep), n = Rome.footways.under(terrain, q[0], q[2], S.back);
      return n && n.in >= S.pass ? n.y : null;
    });
    if (foot[0] === null || foot[1] === null || Math.abs(foot[0] - foot[1]) > 0.14) return false;
    const mid = F.P((a + b) / 2, 0, 0);
    if (Rome.footways.kept(terrain, mid[0], mid[2]) || taken(terrain, F, a, b)) return false;
    const top = Math.max(...foot) + S.high, D = S.deep, at = (u, y, v, ao) => { const p = F.P(u, y, v); p[3] = ao; return p; }, was = E.solid;
    const low = (u) => (u === a ? foot[0] : foot[1]) - 0.2;
    E.solid = true;
    E.quad(at(a, top, 0, 0.8), at(b, top, 0, 0.8), at(b, top, D, 1), at(a, top, D, 1), [0, 1, 0], seat);
    E.quad(at(a, low(a), D, 0.6), at(b, low(b), D, 0.6), at(b, top, D, 1), at(a, top, D, 1), F.n, side);
    for (const [u, s] of [[a, -1], [b, 1]]) E.quad(at(u, low(u), 0, 0.5), at(u, low(u), D, 0.6), at(u, top, D, 1), at(u, top, 0, 0.8), [F.e[0] * s, 0, F.e[1] * s], side);
    E.solid = was;
    const n = Math.max(1, Math.floor((long - 0.2) / S.elbow)), seats = [];
    for (let i = 0; i < n; i++) { const p = F.P((a + b) / 2 + (i - (n - 1) / 2) * S.elbow, 0, S.seat); seats.push([p[0], p[2]]); }
    E.spot({ t: 'bench', x: mid[0], y: top - S.high, z: mid[2], dx: F.o[0], dz: F.o[1], rich: door === 'rich', seats });
    return true;
  }

  Rome.benches = { against, settings };
})(window.Rome);
