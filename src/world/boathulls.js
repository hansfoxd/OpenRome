/**
 * BoatHulls: makes the boats of the river solid and takes whoever stands on one along with it. The solid of a boat is what
 * render/boats.js draws of it (hull, deck, cabin, the cargo now aboard), without its crew, its oars and its ropes, and a wall under it that keeps swimmers off. Only boats
 * beside the player are worked out, every frame anew where they lie; the CollisionWorld gets them as `boats`, which only the player's body asks
 * for (ecs/systems/player.js), so the people of the city walk as if they were not there.
 */
(function (Rome) {
  'use strict';

  const NEAR = 5; // m from the end of a boat within which it is worked out
  const FEET = 0.12; // m between feet and deck that still count as standing on it
  const LEAP = 4; // m: a boat that moved further in one step was put elsewhere (the hour was changed) and takes nobody along
  const MAST = 8; // the part of the drawing that goes down (render/boats.js ANIM)
  const KEEL = 1.7, ROUND = 16; // m under water to which a hull keeps swimmers off, and the sides of that wall
  const SIDES = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]];

  class BoatHulls {
    constructor(river, collision) {
      this.river = river;
      this.collision = collision;
      this.near = []; // [{ boat, x, z, yaw, solid: Collider }]
      this.on = null; // the boat the player is on, also during a jump from its deck
      this._shapes = new Map();
    }

    /** The solid triangles of a boat in its own frame (render/boats.js: +z the bow, y 0 the water), as it is loaded now. */
    _shape(b) {
      if (b.solid) return b.solid; // a boat that is not one of render/boats.js brings its own
      const S = Rome.boatShape(b.kind), up = b.mast < 0.05;
      let aboard = 0;
      while (aboard < S.ranks.length && S.ranks[aboard] <= b.fill + 0.001) aboard++;
      const key = b.kind + '|' + b.load + '|' + aboard + '|' + up;
      let out = this._shapes.get(key);
      if (out) return out;
      out = [];
      for (let v = 0; v < S.soft.length; v += 3) {
        const anim = S.anim[v * 4], load = S.loadK[v];
        if (S.soft[v] || (anim && !(anim === MAST && up)) || (load > -0.5 && load !== b.load) || S.rank[v * 2] > b.fill + 0.001) continue;
        for (let i = v * 3; i < v * 3 + 9; i++) out.push(S.pos[i]);
      }
      const rim = (i) => { const a = (i / ROUND) * 2 * Math.PI, q = (v) => Math.sign(v) * Math.sqrt(Math.abs(v)); return [q(Math.cos(a)) * b.B * 0.42, Math.sin(a) * b.L * 0.46]; }; // nobody swims under it
      for (let i = 0; i < ROUND; i++) { const [x0, z0] = rim(i), [x1, z1] = rim(i + 1); out.push(x0, -KEEL, z0, x0, 0, z0, x1, 0, z1, x0, -KEEL, z0, x1, 0, z1, x1, -KEEL, z1); }
      if (this._shapes.size > 60) this._shapes.clear();
      this._shapes.set(key, out);
      return out;
    }

    /** The boat's solid where it lies now, rocking as it is drawn (boatWorld in render/boats.js). */
    _solid(b) {
      const p = this._shape(b), v = new Float32Array(p.length), s = Math.sin(b.yaw), c = Math.cos(b.yaw), t = Rome.textures.time.value;
      const k = Rome.boatRocking(b), r = Math.sin(t * 0.9 + b.phase) * 0.013 * k, q = Math.sin(t * 0.7 + b.phase * 1.7) * 0.006 * k, up = this.river.net.surface + Math.sin(t * 1.1 + b.phase * 2.3) * 0.025 * k;
      for (let i = 0; i < p.length; i += 3) {
        const y = p[i + 1] + p[i] * r + p[i + 2] * q, x = p[i] - y * r, z = p[i + 2];
        v[i] = b.x + x * c + z * s;
        v[i + 1] = up + y;
        v[i + 2] = b.z - x * s + z * c;
      }
      return new Rome.CollisionWorld.Collider(v);
    }

    /** The boat whose deck is under the feet of a body of radius `r` at `t`, or null. */
    _under(t, r) {
      const own = this.near.filter((h) => h.boat === this.on); // where two lie close, the one one was on
      for (const h of own.concat(this.near)) for (const [dx, dz] of SIDES) {
        const y = this.collision.groundOf(h.solid, t.x + dx * r * 0.8, t.z + dz * r * 0.8, t.y + FEET);
        if (y > t.y - FEET) return h;
      }
      return null;
    }

    /** Before the boats move: which one the player at `t` is on. In the air one stays with the boat one jumped from. */
    stand(t, body, flying) {
      if (flying || body.swims) this.on = null;
      else if (body.grounded || body.climbs) { const h = this._under(t, body.radius); this.on = h ? h.boat : body.climbs ? this.on : null; }
      const b = this.on;
      this._was = b && [b.x, b.z, b.yaw];
    }

    /** After they moved: takes the player along, turned with the boat, and works out the boats that are now beside them. True if they were moved. */
    carry(t, body) {
      const b = this.on, w = this._was;
      let moved = false;
      if (b && (!b.on || Math.hypot(b.x - w[0], b.z - w[1]) > LEAP)) this.on = null;
      else if (b) {
        const turn = b.yaw - w[2], s = Math.sin(turn), c = Math.cos(turn);
        const go = (x, z) => [b.x + (x - w[0]) * c + (z - w[1]) * s, b.z - (x - w[0]) * s + (z - w[1]) * c];
        [t.x, t.z] = go(t.x, t.z);
        t.yaw -= turn;
        if (body.climbs) for (const p of [body.climbs.from, body.climbs.to]) [p[0], p[2]] = go(p[0], p[2]);
        moved = true;
      }
      this.near = this.river.boats.filter((q) => q.on && Math.hypot(q.x - t.x, q.z - t.z) < q.L / 2 + NEAR).map((q) => ({ boat: q, solid: this._solid(q) }));
      const own = this.on && body.grounded; // on a deck a boat that passes too close does not sweep one off
      this.collision.boats = this.near.filter((h) => !own || h.boat === this.on).map((h) => h.solid);
      return moved;
    }

    /** None are there: the city is being edited. */
    clear() { this.near = this.collision.boats = []; this.on = null; }
  }

  Rome.BoatHulls = BoatHulls;
})(window.Rome);
