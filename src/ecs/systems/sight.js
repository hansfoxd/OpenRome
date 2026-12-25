/**
 * SightSystem: how far one sees, by how high one is. In the streets the view ends in haze where the city is no longer built. High
 * above them that would be a wall of smoke all round, so on the way up the haze thins (`uAloft`, render/atmosphere.js), the open
 * country comes in from the map's edge to the hills (render/country.js), and the city is built much further out. Until a
 * chunk is there, and where the quality setting leaves it out, the ground has the colours of its roofs (the carpet).
 *
 * At the edge of what is built the country lies in plain sight, so there it is the same at any height, on foot too.
 */
(function (Rome) {
  'use strict';

  const RISE = [20, 55]; // m above the ground: where the view begins to be that of the air, and where it is all that
  const EASE = 0.5; // s, as a cliff or a jump changes the height at once
  const EDGE = [150, 450]; // m from the edge of what is built: up to the first the view is all that of the air, from the second on height alone says
  const LOOK = 50; // m between the places looked at for that edge on part of the map
  const MORE = 45, LESS = 25; // m: above the one more of the city is built, below the other it goes again
  const LAY = 0.25; // s between two looks at which chunks are there

  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  class SightSystem {
    constructor(plan, render, streaming) {
      this.name = 'Sight';
      this.order = Rome.SystemOrder.Sight;
      this.plan = plan;
      this.render = render;
      this.streaming = streaming;
      this.near = streaming.loadRadius;
      this.far = Rome.quality.presets[Rome.quality.current].aloft;
      this.wide = false; // whether the city is built as far as one sees from the air
      this.aloft = 0;
      this.carpet = null;
      this._wait = 0;
      this._seen = -1;
    }

    /** Metres up to which the city is built: `near` in the streets, `far` from high up (ui/quality.js). */
    setReach(near, far) {
      this.near = near;
      this.far = far || 0;
      this._reach();
    }

    _reach() { this.streaming.setReach(this.wide ? Math.max(this.near, this.far) : this.near); }

    update(dt, world) {
      const eye = world.first(['CameraTarget', 'Transform']);
      if (!eye) return;
      const t = eye[2], high = t.y - (this.plan.ground ? this.plan.ground.heightAt(t.x, t.z) : 0);
      const out = 1 - smooth(EDGE[0], EDGE[1], this._toEdge(t.x, t.z)), want = Math.max(out, smooth(RISE[0], RISE[1], high));
      this.aloft += (want - this.aloft) * (1 - Math.exp(-dt / EASE));
      if (Math.abs(want - this.aloft) < 0.003) this.aloft = want;
      this.render.setAloft(this.aloft, high);
      const wide = high > (this.wide ? LESS : MORE) || out > (this.wide ? 0 : 0.5);
      if (wide !== this.wide) { this.wide = wide; this._reach(); }
      if (this.aloft > 0) this._lay(dt);
    }

    /** How far (x, z) is from the edge of the map, or of the part of it that is built; about, and no more than EDGE[1] tells. */
    _toEdge(x, z) {
      const plan = this.plan, b = plan.bounds;
      if (!b) return Infinity;
      let d = Math.max(0, Math.min(x - b.minX, b.maxX - x, z - b.minZ, b.maxZ - z));
      if (plan.limit) {
        for (let r = 0; r < Math.min(d, EDGE[1]); r += LOOK) {
          for (let a = 0; a < 8; a++) if (!plan.built(x + r * Math.cos((a * Math.PI) / 4), z + r * Math.sin((a * Math.PI) / 4))) { d = r; break; }
        }
      }
      return d;
    }

    /** Keeps the carpet to where nothing is built. */
    _lay(dt) {
      if (!this.carpet) this.carpet = new Rome.country.Carpet(this.plan, this.streaming.loaded);
      this._wait -= dt;
      const n = this.streaming.placed;
      if (this._wait > 0 || n === this._seen) return;
      this._wait = LAY;
      this._seen = n;
      this.carpet.lay();
    }
  }

  Rome.systems.SightSystem = SightSystem;
})(window.Rome);
