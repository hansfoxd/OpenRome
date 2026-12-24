/**
 * Landing: where the player is set down to see a place (plan/places.js), and which way they look. It tries spots in the order
 * they would be liked best (the way in, the front, the nearest street, then all round) and takes the first good one where a
 * body can stand: on the ground, outside every wall, not on a roof, in the water or in a gap too narrow for it, and with the
 * place in sight. It needs the ground's solids round the place, so the chunks there have to be loaded near (ecs/systems/travel.js).
 */
(function (Rome) {
  'use strict';

  const G = Rome.geom;
  const RADIUS = 0.6, HEIGHT = 1.8, EYE = 1.65, STEP = 0.45; // m: a little more room than the body needs
  const FLOOR = 2.5; // m above the terrain that still counts as ground: paving, terraces, wide steps
  const EDGE = 4; // m kept from the end of the map

  const add = (p, d, k) => [p[0] + d[0] * k, p[1] + d[1] * k];
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const yawTo = (a, b) => Math.atan2(b[0] - a[0], a[1] - b[1]);
  const round = (n) => Array.from({ length: n }, (_, i) => [Math.sin((i * 2 * Math.PI) / n), -Math.cos((i * 2 * Math.PI) / n)]);

  class Landing {
    constructor(plan, terrain, collision) {
      this.plan = plan;
      this.terrain = terrain;
      this.collision = collision;
    }

    // ---------------------------------------------------------------- can one stand there

    /** The height of the ground one stands on at (x, z), at most `reach` over the terrain or over `y` when it is given. */
    _ground(x, z, reach, y) {
      const h = this.terrain.heightAt(x, z);
      return Math.max(h, this.collision.groundAt(x, z, (y === undefined ? h : y) + reach));
    }

    /** The feet's height at p, or null where nobody could stand. `floor`: a floor indoors, whose height it is. */
    stand(p, floor) {
      const [x, z] = p, c = this.collision, indoors = floor !== undefined;
      if (!this.plan.walkable(x, z, EDGE)) return null;
      const reach = indoors ? 0.6 : FLOOR, y = this._ground(x, z, reach, floor);
      if (indoors && Math.abs(y - floor) > 0.6) return null;
      if (c.insideAt(x, z, y + 0.05) > y) return null; // in a wall, or under a solid terrace
      if (c.ceilingAt(x, z, y + 0.1) < (indoors ? y + HEIGHT + 0.1 : Infinity)) return null;
      if (c.pushOut({ x, z }, RADIUS, y + STEP, y + HEIGHT)) return null;
      for (const d of round(8)) if (Math.abs(this._ground(x + d[0] * 0.8, z + d[1] * 0.8, reach, floor) - y) > 0.5) return null; // the edge of something
      return this._inWater(x, z, y) ? null : y;
    }

    /** The nearest place round `p` where one can stand, up to `far` metres off, looked for every `step`: { x, y, z }, or null. `fits(y)`: whether that height will do. */
    nearest(p, far, step, fits = () => true) {
      for (let r = 0; r <= far; r += step) for (const d of r ? round(16) : [[0, 0]]) {
        const at = add(p, d, r), y = this.stand(at);
        if (y !== null && fits(y)) return { x: at[0], y, z: at[1] };
      }
      return null;
    }

    _inWater(x, z, y) {
      return this.plan.records('waters').some((r) => (r.state || 'open') === 'open' && Array.isArray(r.polygon)
        && !(y > r.surface + 1.5) && G.pointInRing(x, z, r.polygon)); // well above it is a bridge or a quay
    }

    /** From the eye at `p` (feet at y) to `to`, less the last `short` metres: nothing solid between, and no rise of the ground. */
    _sees(p, y, to, height, short) {
      const d = dist(p, to), k = Math.max(0, d - short) / (d || 1), rise = height - y - EYE;
      for (let s = 3; s < d * k; s += 3) if (y + EYE + (rise * s) / d < this.terrain.heightAt(p[0] + ((to[0] - p[0]) * s) / d, p[1] + ((to[1] - p[1]) * s) / d)) return false;
      return this.collision.clear(p[0], y + EYE, p[1], p[0] + (to[0] - p[0]) * k, y + EYE + rise * k, p[1] + (to[1] - p[1]) * k);
    }

    // ---------------------------------------------------------------- streets

    /** Points on the streets within `reach` metres of `p`, nearest first, with the way the street runs: { at, way, d }. */
    _streets(p, reach) {
      const out = [];
      for (const r of this.plan.records('streets')) {
        for (let i = 0; i + 1 < (r.points || []).length; i++) {
          const a = r.points[i], b = r.points[i + 1], len = dist(a, b);
          if (!len || G.distToSegment(p[0], p[1], a, b).d > reach) continue;
          const way = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
          for (let s = 1; s < len; s += 5) {
            const at = add(a, way, s), d = dist(at, p);
            if (d <= reach) out.push({ at, way, d });
          }
        }
      }
      return out.sort((a, b) => a.d - b.d);
    }

    _onStreet(p) {
      const [x, z] = p;
      const street = this.plan.records('streets').some((r) => (r.points || []).some((a, i) => i && G.distToSegment(x, z, r.points[i - 1], a).d < (r.width || 4) / 2 + 0.5));
      return street || this.plan.records('footprints').some((r) => r.type === 'plaza' && G.pointInRing(x, z, r.polygon));
    }

    // ---------------------------------------------------------------- the spots to try

    /**
     * The spots for a place, the best liked first: { at, look, first, height, short, floor }. `look` is what one faces, `height`
     * how high it is there, `short` how far before it the line of sight may end, `first` that it is taken at once if it is good.
     */
    *_spots(place) {
      const by = { landmark: '_atLandmark', square: '_onSquare', street: '_onRoad', round: '_round', statue: '_round', writing: '_before', door: '_atDoor', bank: '_onBank', beside: '_beside', person: '_withPerson' };
      if (by[place.spot]) yield* this[by[place.spot]](place);
      yield* this._onGround(place);
    }

    *_atLandmark(place) {
      const rec = place.rec, pos = rec.position, box = Rome.modelBox(rec.modelId);
      const base = this.terrain.heightAt(pos[0], pos[1]);
      if (!box) { yield* this._round(place); return; }
      const h = ((rec.headingDeg || 0) * Math.PI) / 180, c = Math.cos(h), s = Math.sin(h);
      const turn = (x, z) => [x * c - z * s, x * s + z * c]; // model frame (z south of the front) to the world
      const world = (x, z) => add(pos, turn(x, z), 1);
      const mx = (box.x0 + box.x1) / 2, mz = (box.z0 + box.z1) / 2, height = base + Math.min(6, Math.max(1.5, box.top * 0.6));
      // The spot that the plan gives, else its way in, or that of the games.
      const spot = Array.isArray(rec.arrive) && rec.arrive.every((p) => Array.isArray(p) && p.length > 1 && p.every(Number.isFinite)) ? rec.arrive : [];
      if (spot.length === 2) yield { at: spot[0], look: spot[1], height: spot[1].length > 2 ? spot[1][2] : height, short: Infinity, first: true };
      if (Array.isArray(rec.approach) && rec.approach.length > 1) yield { at: rec.approach[0], look: rec.approach[rec.approach.length - 1], height, short: Infinity, first: true };
      const door = (Rome.gamesDoors || []).find((d) => d.record === rec.id);
      if (door) for (const d of [30, 20, 6]) yield { at: world(door.at[0] + door.out[0] * d, -(door.at[1] + door.out[1] * d)), look: world(door.at[0] - door.out[0] * 30, -(door.at[1] - door.out[1] * 30)), height, short: 38, first: true };
      // Before the front (north in the model's frame), as far back as shows it whole.
      const far = Math.max(7, Math.min(32, box.top * 0.9 + 4)), wide = (box.x1 - box.x0) / 5;
      for (const d of [far, far * 0.6, far * 1.5, 4]) for (const x of [0, wide, -wide]) yield { at: world(mx + x, box.z0 - d), look: world(mx + x / 2, box.z0 + 2), height, short: 3.5, first: true };
      // The nearest streets, then the other sides.
      const near = (p) => { const dx = p[0] - pos[0], dz = p[1] - pos[1], x = dx * c + dz * s, z = -dx * s + dz * c; return world(Math.max(box.x0, Math.min(box.x1, x)), Math.max(box.z0, Math.min(box.z1, z))); };
      const streets = this._streets(world(mx, mz), box.r + 60).map((q) => ({ at: q.at, look: near(q.at), d: dist(q.at, near(q.at)) }))
        .filter((q) => q.d > 3 && q.d < 50).sort((a, b) => a.d - b.d);
      for (const q of streets.slice(0, 40)) yield { at: q.at, look: q.look, height, short: 2 };
      for (const d of [far, far * 0.5, far * 1.6]) {
        for (const x of [mx, mx + wide, mx - wide]) yield { at: world(x, box.z1 + d), look: world(x, box.z1), height, short: 2 };
        for (const z of [mz, box.z0 * 0.6 + box.z1 * 0.4, box.z0 * 0.4 + box.z1 * 0.6]) for (const [x, k] of [[box.x0, -1], [box.x1, 1]]) yield { at: world(x + k * d, z), look: world(x, z), height, short: 2 };
      }
    }

    /** At the side of an open square, looking over it. */
    *_onSquare(place) {
      const ring = place.pts, box = [Infinity, Infinity, -Infinity, -Infinity];
      for (const p of ring) { box[0] = Math.min(box[0], p[0]); box[1] = Math.min(box[1], p[1]); box[2] = Math.max(box[2], p[0]); box[3] = Math.max(box[3], p[1]); }
      // the middle: the point inside that is farthest from the edges, as the centre of a bent outline may lie outside it
      let mid = place.pos, most = -1;
      for (let i = 1; i < 14; i++) for (let j = 1; j < 14; j++) {
        const p = [box[0] + ((box[2] - box[0]) * i) / 14, box[1] + ((box[3] - box[1]) * j) / 14];
        if (!G.pointInRing(p[0], p[1], ring)) continue;
        const d = Math.min(...ring.map((a, k) => G.distToSegment(p[0], p[1], a, ring[(k + 1) % ring.length]).d));
        if (d > most) { most = d; mid = p; }
      }
      const spots = [], height = this.terrain.heightAt(mid[0], mid[1]) + 1.5;
      for (const d of round(24)) {
        let r = 0;
        while (r < 120 && G.pointInRing(mid[0] + d[0] * (r + 3), mid[1] + d[1] * (r + 3), ring)) r += 2;
        for (const k of [1, 0.75, 0.5]) spots.push({ at: add(mid, d, r * k), look: mid, height, short: 2, first: true, r: r * k });
      }
      yield* spots.filter((q) => q.r > 3).sort((a, b) => b.r - a.r);
      yield { at: mid, look: add(mid, [0, -1], 10), height, short: 9, first: true };
    }

    /** On the street, looking along it. */
    *_onRoad(place) {
      const pts = place.pts, len = G.pathLength(pts);
      let mid = 0, best = Infinity;
      for (let s = 0; s <= len; s += 4) { const d = dist(G.pointAlong(pts, s), place.pos); if (d < best) { best = d; mid = s; } }
      for (let k = 0; k <= len; k += 5) for (const s of k ? [mid + k, mid - k] : [mid]) {
        if (s < 0 || s > len) continue;
        const at = G.pointAlong(pts, s), on = s < len / 2 ? s + 14 : s - 14, look = G.pointAlong(pts, Math.max(0, Math.min(len, on)));
        yield { at, look, height: this.terrain.heightAt(look[0], look[1]) + EYE, short: 4, first: true };
      }
    }

    /** Round a thing that stands free: a gate, a statue. */
    *_round(place) {
      const pos = place.pos, statue = place.spot === 'statue', height = this.terrain.heightAt(pos[0], pos[1]) + (statue ? 3 : 4);
      const h = ((place.rec.headingDeg || 0) * Math.PI) / 180, front = [Math.sin(h), -Math.cos(h)];
      if (statue) for (const d of [8, 6, 11]) yield { at: add(pos, front, d), look: pos, height, short: 3.5, first: true };
      else for (const q of this._streets(pos, 34)) if (q.d > 13) yield { at: q.at, look: pos, height, short: 7, first: true };
      for (const r of statue ? [8, 5, 12] : [18, 13, 25]) for (const d of round(16)) yield { at: add(pos, d, r), look: pos, height, short: statue ? 3.5 : 7 };
    }

    /** Before the writing or the painted gable on a front. */
    *_before(place) {
      const { pos, out, rec } = place, y1 = rec.y1 || 4, side = [-out[1], out[0]];
      const lm = this.plan.get('landmarks', rec.landmarkId).position, height = this.terrain.heightAt(lm[0], lm[1]) + ((rec.y0 || 0) + y1) / 2;
      for (const d of [y1 * 1.1 + 3, y1 * 1.6 + 4, y1 * 0.7 + 2, y1 * 2.4 + 6]) for (const x of [0, 4, -4, 9, -9]) yield { at: add(add(pos, out, d), side, x), look: pos, height, short: 1.5, first: true };
    }

    /** On the bank of open water, looking over it. */
    *_onBank(place) {
      const ring = place.pts, spots = [];
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i], b = ring[(i + 1) % ring.length], len = dist(a, b);
        if (len < 1) continue;
        let out = [(b[1] - a[1]) / len, (a[0] - b[0]) / len];
        if (G.signedArea(ring) < 0) out = [-out[0], -out[1]];
        for (let s = Math.min(8, len / 2); s < len; s += 16) {
          const edge = [a[0] + ((b[0] - a[0]) * s) / len, a[1] + ((b[1] - a[1]) * s) / len];
          const over = Math.min(25, Math.sqrt(Math.abs(G.signedArea(ring))) / 3), look = add(edge, out, -over); // far enough out to see the water, not only its edge
          if (!G.pointInRing(look[0], look[1], ring)) continue;
          for (const d of [3, 6, 11, 18, 28]) spots.push({ at: add(edge, out, d), look, height: (place.rec.surface || 0) + 0.5, short: over - 2, first: true, d: dist(edge, place.pos) + d * 6 });
        }
      }
      yield* spots.sort((a, b) => a.d - b.d);
    }

    /** Beside a long thing: an aqueduct, a canal. */
    *_beside(place) {
      const pts = place.pts, len = G.pathLength(pts), spots = [];
      for (let s = Math.min(5, len / 2); s <= len; s += 15) {
        const p = G.pointAlong(pts, s), q = G.pointAlong(pts, Math.min(len, s + 1)), o = G.pointAlong(pts, Math.max(0, s - 1)), l = dist(o, q) || 1;
        const side = [-(q[1] - o[1]) / l, (q[0] - o[0]) / l];
        for (const d of [14, 20, 10, 28]) for (const k of [1, -1]) {
          spots.push({ at: add(p, side, d * k), look: p, height: this.terrain.heightAt(p[0], p[1]) + (place.kind === 'watercourses' ? 0 : 4), short: 4, d: dist(p, place.pos) + d, first: true });
        }
      }
      yield* spots.sort((a, b) => a.d - b.d).slice(0, 160);
    }

    /** Before a talking character, where they are now. */
    *_withPerson(place) {
      const now = new Rome.characters.Character(place.rec, this.terrain).next(Rome.clock.t).seg, pos = [now[0], now[2]], floor = now[1];
      const ahead = yawTo(pos, [now[4], now[6]]);
      for (const r of [2.4, 3.2, 1.8, 4.5]) for (const turn of [0, 0.5, -0.5, 1, -1, 1.7, -1.7, 2.4, -2.4, Math.PI]) {
        yield { at: add(pos, [Math.sin(ahead + turn), -Math.cos(ahead + turn)], r), look: pos, height: floor + 1.5, short: 0.5, floor, first: true };
      }
    }

    /** At the way in to a game mode inside a building (ui/gamesgate.js), near enough to go in by it: where one comes out of it again, else round it. */
    *_atDoor(place) {
      const { door, host } = place.rec, o = host.position, floor = this.terrain.heightAt(o[0], o[1]), height = floor + 1.5;
      const h = ((host.headingDeg || 0) * Math.PI) / 180, c = Math.cos(h), s = Math.sin(h);
      if (door.back) { const [x, y] = door.back; yield { at: [o[0] + x * c + y * s, o[1] + x * s - y * c], look: place.pos, height, short: 0.5, floor, first: true }; }
      for (const k of [0.85, 0.6]) for (const d of round(16)) yield { at: add(place.pos, d, (door.reach || 7) * k), look: place.pos, height, short: 0.5, floor, first: true };
    }

    /** A hill, a district or whatever has no better spot: on the nearest street, looking along it, or on open ground. */
    *_onGround(place) {
      const pos = place.pos;
      for (const q of this._streets(pos, 150).slice(0, 60)) {
        for (const k of [1, -1]) yield { at: q.at, look: add(q.at, q.way, 14 * k), height: this.terrain.heightAt(...add(q.at, q.way, 14 * k)) + EYE, short: 2, first: place.spot === 'ground' };
      }
      for (let r = 0; r <= 120; r += r < 30 ? 5 : 10) for (const d of r ? round(12) : [[0, 0]]) {
        const at = add(pos, d, r);
        yield { at, look: r > 12 ? pos : add(at, [0, -1], 12), height: this.terrain.heightAt(pos[0], pos[1]) + 3, short: 4 };
      }
    }

    // ---------------------------------------------------------------- the choice

    /** Where one is likely to stand, before the solids there are loaded: [x, z] on the map. */
    guess(place) {
      const first = this._spots(place).next().value, p = place.spot === 'landmark' && first ? first.at : place.pos;
      const at = { x: p[0], z: p[1] };
      this.plan.hold(at, EDGE);
      return [at.x, at.z];
    }

    /** The spot for a place: { x, y, z, yaw, pitch }. */
    find(place) {
      let best = null, most = -1;
      for (const q of this._spots(place)) {
        const y = this.stand(q.at, q.floor);
        if (y === null) continue;
        const sees = this._sees(q.at, y, q.look, q.height, q.short), value = (sees ? 2 : 0) + (this._onStreet(q.at) ? 1 : 0);
        if (value > most) { most = value; best = Object.assign({ y }, q); }
        if (sees && (q.first || value === 3)) break;
      }
      const p = best ? best.at : this.guess(place), look = best ? best.look : place.pos;
      // Nowhere to stand: on top of whatever is there, which is still not inside it.
      const y = best ? best.y : Math.max(this.terrain.heightAt(p[0], p[1]), this.collision.groundAt(p[0], p[1], Infinity));
      const rise = best ? Math.atan2(best.height - y - EYE, Math.max(1, dist(p, look))) : 0;
      return { x: p[0], y, z: p[1], yaw: yawTo(p, look), pitch: Math.max(-0.35, Math.min(0.3, rise)), sure: !!best, seen: most >= 2 };
    }
  }

  Rome.Landing = Landing;
})(window.Rome);
