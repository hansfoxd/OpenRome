/**
 * Which stairs lead up to a flat, and where its room lies: behind every open street stair of the ordinary houses (world/blocks.js) a flat (flats/flats.js) is
 * looked for that fits between the walls of the house, clear of the shops and of the flats of its other stairs, with a window on the street. Where none fits, the stair stays as it is.
 *
 * In the chunk nothing changes but this: what shuts off the short stair behind the door is no longer solid. A house hands on its flats with `Emit.f`, each
 * with the triangles that stand in its place in the chunk (`hide`), and `store` has them while the chunk is loaded. Drawn they are near the camera only (flats/system.js).
 */
(function (Rome) {
  'use strict';

  const { WIDE, WALL, FRONT, FOOT, RISE } = Rome.flatkit.SIZE;
  const LAYOUT = {
    /** Two flights, to the second floor: the room is beside the stair, at the front. `more`: the room lies `deep` m behind the front. */
    high: { storeys: 3, going: [0.28, 0.25, 0.22], landing: [1.18, 1.02], before: 1.05, least: 2.6, most: 4.2, deep: [4.2, 3.6, 3.1] },
    /** One flight, to the first floor: the room is beside it, over the shop, from the front to the back. */
    low: { storeys: 2, going: [0.28, 0.25, 0.22, 0.19, 0.17, 0.15], landing: [1.1, 1], least: 2.4, most: 4.2 },
  };
  const HIGH = 0.6; // of the houses tall enough, those with the room on the second floor
  const EDGE = 0.12; // m of wall outside a flat
  const MARGIN = 0.06; // m between a window and the walls of the room
  const REACH = 1.5; // m the street door of a record (data/city/flats.js) may lie from where it says
  const SHUT = /_shut$/; // windows whose shutters are closed
  const CLEAR = 3.4; // m: over the rooms of the ground floor

  /** The heights over the floor of the house: of the floors one and two and the ceilings over them. */
  function heights(levels) {
    const up = (s) => (levels[s + 1] === undefined ? 0 : levels[s + 1] - levels[s]);
    return { low: levels[1] - levels[0], lowTop: Math.min(2.75, up(1) - 0.2), high: levels[2] - levels[0], highTop: Math.min(2.75, up(2) - 0.2) };
  }

  /**
   * The flats of house `b`, once it is drawn into `E`. `stairs`: its open street stairs, { wi, k, i, F, h, from, end, leaf }, where F is the face the bay is on, h the doorway,
   * and `from`, `to`, `end` and `leaf` the triangles of the short stair, of what shuts it off, and the first of the door at its head. `windows`: those of the upper floors one could look through,
   * { wi, k, s, F, h, kind, at }, `at` the first triangle of their dark back. `levels`: the floors of each wing.
   */
  function house(E, b, grounds, stairs, windows, levels) {
    if (!b.lot || !stairs.length) return;
    const kit = Rome.blockfill.kit, { quad, taken } = kit.roomsOf(b), rings = b.wings.map((w) => w.ring), recs = Rome.data.get('flats') || [];
    const meet = (own, l, but) => l.some((q) => q !== but && q.of !== but && kit.quadsMeet(q, own));
    const strip = (t, d) => Object.assign(quad(t.F, t.h.x0, t.h.x1, 0, d), { of: t });
    // what is in the way on the ground, and on the floors over it the short stairs of the other doors
    for (const G of grounds.flat()) if (G) G.bays.forEach((y, i) => {
      if (y && y.room) taken.push(quad(G.F, y.room.x0, y.room.x1, FRONT, FRONT + y.room.deep));
      else if (G.kinds[i] === 'passage') { const m = (G.joints[i] + G.joints[i + 1]) / 2; taken.push(quad(G.F, m - 1.4, m + 1.4, 0, 7)); }
    });
    const floors = [taken, stairs.map((t) => strip(t, 3.4)), []];

    /** Whether x0..x1 of face F, d0 to d1 behind it, is inside the walls on floor `s` and free there. */
    const free = (F, x0, x1, d0, d1, s, but) => {
      const n = Math.max(1, Math.ceil((d1 - d0) / 2)), a = x0 - EDGE, c = x1 + EDGE;
      for (let j = 0; j <= n; j++) {
        const d = j === n ? d1 + EDGE : d0 + 0.04 + ((d1 - d0) * j) / n;
        for (const x of j === n ? [a, (a + c) / 2, c] : [a, c]) {
          const p = F.S[0] + F.e[0] * x - F.o[0] * d, q = F.S[1] + F.e[1] * x - F.o[1] * d;
          if (!rings.some((r, wi) => levels[wi].length > s + 1 && Rome.geom.pointInRing(p, q, r))) return false;
        }
      }
      return !meet(quad(F, x0, x1, d0, d1), floors[s], but);
    };

    for (const t of stairs) {
      const { F, h, wi, k } = t, arc = F.arc || 0, H = heights(levels[wi]), r = kit.rng(kit.h2(b.seed, wi * 64 + k * 8 + t.i, 947));
      const depth = kit.wingDepth(b.wings[wi], k) - arc - EDGE, front = FRONT - arc, door = F.P((h.x0 + h.x1) / 2, 0, 0), n = Math.max(3, Math.round(H.low / RISE));
      const rec = recs.find((q) => Math.hypot(q.door[0] - door[0], q.door[1] - door[2]) < REACH) || null;
      const want = rec ? 9 : 2.5 + r() * 1.7, first = r() < HIGH || rec || arc, sides = r() < 0.5 ? [1, -1] : [-1, 1];
      let best = null;
      for (const name of first ? ['high', 'low'] : ['low', 'high']) {
        const L = LAYOUT[name], high = name === 'high';
        if ((best && best.score < 9) || levels[wi].length - 1 < L.storeys) continue;
        // the longest steps that leave place for the landings, and that are over the ceilings of the shops before they come to one
        let go = 0, back = 0;
        for (const land of L.landing) for (const g of L.going) {
          if (go) break;
          const d = FOOT + n * g + land, over = Math.min(d, FOOT + Math.ceil(CLEAR / RISE) * g);
          if (d > depth || (high && FOOT + n * g - Math.round((H.high - H.low) / RISE) * g < FRONT + L.before)) continue;
          if (free(F, h.x0, h.x1, 0, d, 1, t) && !meet(quad(F, h.x0, h.x1, 0, over), floors[0], t)) { go = g; back = d; }
        }
        if (!go) continue;
        for (const s of sides) {
          const xs = s > 0 ? h.x0 : h.x1, room = (high ? 2 : 1) * (WIDE + WALL), span = (u0, u1) => [Math.min(xs + s * u0, xs + s * u1), Math.max(xs + s * u0, xs + s * u1)];
          if (high && (!free(F, ...span(WIDE, 2 * WIDE + WALL), front, back, 1, t) || !free(F, ...span(0, 2 * WIDE + WALL), front, back, 2, t))) continue;
          for (const deep of high ? L.deep : [back - front]) {
            let found = false;
            for (let w = L.least; w <= L.most + 1e-6; w += 0.2) {
              if (!free(F, ...span(room, room + w), front, front + deep, high ? 2 : 1, t)) break;
              const [x0, x1] = span(room, room + w), seen = windows.filter((q) => q.wi === wi && q.k === k && q.s === (high ? 2 : 1) && within(F, q, x0 + MARGIN, x1 - MARGIN));
              found = true;
              // a window to look out of before one with its shutters closed, and that before none
              const open = seen.filter((q) => !SHUT.test(q.kind)).length, score = Math.abs(w - want) - (open > 1 ? 0.3 : 0) + (open ? 0 : seen.length ? 10 : 20);
              if (!best || score < best.score) best = { score, name, high, go, back, s, xs, w, deep, seen, room, span };
            }
            if (found) break; // no need to make it less deep
          }
        }
      }
      if (!best) { if (house.missed) house.missed(b, t, depth); continue; }
      const { high, s, xs, back, seen, room, span, w, deep } = best, own = (d0, d1, u0, u1) => quad(F, ...span(u0, u1), d0, d1);
      floors[0].push(own(0, back, 0, WIDE)); floors[1].push(own(0, back, 0, WIDE));
      if (high) { floors[1].push(own(front, back, WIDE, 2 * WIDE + WALL)); floors[2].push(own(front, back, 0, 2 * WIDE + WALL)); }
      floors[high ? 2 : 1].push(own(front, front + deep, room, room + w));
      if (high) for (const q of windows) if (q.wi === wi && q.k === k && q.s === 2 && within(F, q, ...span(WIDE + WALL + MARGIN, 2 * WIDE + WALL - MARGIN))) seen.push(q);
      const flat = new Rome.flatkit.Flat({ id: b.lot.id + '.' + wi + '.' + k + '.' + t.i, owner: b.lot.id, rec, tier: b.tier, seed: kit.h2(b.seed, wi * 64 + k * 8 + t.i, 951), F, xs, s, floorY: b.floorY, high, go: best.go, back, front, wide: w, deep, H, n, eaves: b.wings[wi].eaves - b.floorY });
      flat.hide = [[t.leaf, t.to], [t.from, t.leaf]].concat(seen.filter((q) => !SHUT.test(q.kind)).map((q) => [q.at, q.at + 2]));
      for (const q of seen) flat.look(q, SHUT.test(q.kind));
      for (let i = t.end[0]; i < t.end[1]; i++) E.t[i * 10 + 1] = false;
      (E.f = E.f || []).push(flat);
    }
  }

  /** Whether window `q` of a face alongside F lies between x0 and x1 of F. */
  function within(F, q, x0, x1) {
    const at = (x) => { const p = q.F.P(x, 0, 0); return (p[0] - F.S[0]) * F.e[0] + (p[2] - F.S[1]) * F.e[1]; }, a = at(q.h.x0), b = at(q.h.x1);
    return Math.min(a, b) > x0 && Math.max(a, b) < x1;
  }

  /** The flats of the chunks that are loaded: chunk key -> { mesh, list }. */
  const store = new Map();
  Object.assign(Rome.flatkit, { house, LAYOUT, store,
    /** Takes the flats of a chunk, or none, in place of those it had. The doors at the head of their short stairs go for good, or they would vanish as one comes near. */
    set(key, mesh) {
      const list = mesh && mesh.userData.flats;
      if (!list) { store.delete(key); return; }
      Rome.flatkit.fold(mesh, list.map((flat) => flat.hide[0]));
      store.set(key, { mesh, list });
    },
    /** The flats as places of the travel menu (plan/places.js): one is set down on the street before the door, at `arrive`. Only those with a record. */
    places(plan) {
      if (plan.monumentsOnly) return [];
      return (Rome.data.get('flats') || []).map((rec) => {
        const [x, z] = rec.arrive, yaw = Math.atan2(rec.door[0] - x, z - rec.door[1]);
        return { key: 'flats:' + rec.id, kind: 'flats', rec, group: 'special', icon: 'special', name: rec.name, english: rec.english, about: rec.description, near: '', special: 'room to climb to',
          pos: rec.door, pts: [rec.door], spot: 'view', view: { x, y: 0, z, yaw, pitch: 0.1, flying: false }, open: plan.walkable(x, z, 4) };
      });
    } });
})(window.Rome);
